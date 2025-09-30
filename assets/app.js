(() => {
  const $ = (sel) => document.querySelector(sel);

  const el = {
    accessCode: $('#accessCode'),
    model: { value: 'gpt-4o-mini' },
    school: $('#school'),
    classno: $('#classno'),
    student: $('#student'),
    subject: $('#subject'),
    course: $('#course'),
    charlimit: $('#charlimit'),
    activity: $('#activity'),
    generate: $('#generate'),
    stop: $('#stop'),
    copy: $('#copy'),
    download: $('#download'),
    output: $('#output'),
    status: $('#status'),
    clearAll: $('#clearAll'),
  };

  const STORAGE_KEY = 'stspec.app.v2';
  let controller = null;

  const COURSE_COMMON = {
    'ai-math': '인공지능의 수학적 기초를 학습하는 수업을 통해 인공지능에 대한 기본 개념과 인공지능의 구현에 사용되는 수학적 원리를 탐구함.',
    'chatgpt-math': 'ChatGPT의 수학적 기초를 학습하는 수업을 통해 생성형 인공지능에 대한 기본 개념과 인공지능의 구현에 사용되는 수학적 원리를 탐구함.',
    'creative-math-lab': '일상생활에서 수학이 얼마나 유용하게 사용되고 있는가를 알아보는 수업을 통해 현대인들의 일상에 많은 영향을 주고 있는 인공지능에 대한 기본 개념과 인공지능의 구현에 사용되는 수학적 원리를 탐구함.',
    'visual-nn': '인공신경망의 원리를 학습하는 수업을 통해 딥러닝 기반 인공지능에 대한 기본 개념과 딥러닝의 구현에 사용되는 수학적 원리를 탐구하였으며, 인공신경망 설계 프로그램을 통해 이미지를 분류하는 인공지능의 구현 과정을 실습함.',
  };

  function getCourseCommon() {
    const key = el.course?.value || '';
    return COURSE_COMMON[key] || '';
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      Object.entries(data).forEach(([k, v]) => {
        if (el[k] && typeof el[k].value !== 'undefined') {
          el[k].value = v ?? '';
        }
      });
    } catch (e) {
      console.warn('Failed to load state', e);
    }
  }

  function saveState() {
    const data = {
      accessCode: el.accessCode?.value,
      model: el.model.value,
      school: el.school.value,
      classno: el.classno.value,
      student: el.student.value,
      subject: el.subject.value,
      course: el.course?.value,
      charlimit: el.charlimit.value,
      activity: el.activity.value,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save state', e);
    }
  }

  function setBusy(isBusy) {
    el.generate.disabled = isBusy;
    el.stop.disabled = !isBusy;
    el.copy.disabled = isBusy;
    el.download.disabled = isBusy;
    el.status.textContent = isBusy ? '생성 중...' : '';
  }

  function buildPrompt() {
    const school = el.school.value.trim();
    const classno = el.classno.value.trim();
    const student = el.student.value.trim();
    const subject = el.subject.value.trim();
    const charlimit = el.charlimit.value.trim();
    const activity = el.activity.value.trim();
    const courseCommon = getCourseCommon();

    const rules = [
      '3인칭, 교사 시점, 객관적 서술',
      '과장/미확인 수치 금지, 사실 기반',
      '문장 5~8문장, 450~700자 권장',
      '역량(지식·기능·태도) 균형, 과정 중심',
      '금지어: 최고, 완벽, 압도적 등 과장 표현',
      '맞춤법/띄어쓰기 준수',
    ];

    const meta = [
      school && `학교: ${school}`,
      classno && `학년/반/번호: ${classno}`,
      student && `이름: ${student}`,
      subject && `과목: ${subject}`,
    ].filter(Boolean).join('\n');

    const limitLine = charlimit ? `- 분량: 약 ${charlimit}자 내외\n` : '';
    const courseLine = courseCommon
      ? `- 첫 문장은 다음 공통문구로 고정: "${courseCommon}"\n- 공통문구는 다시 출력하지 말고, 그 다음 문장부터 이어서 작성\n`
      : '';

    return `역할: 한국 중·고등학교 생기부 '세부능력 및 특기사항(세특)' 작성 보조 교사\n\n출력 규칙:\n- ${rules.join('\n- ')}\n${limitLine}${courseLine}\n학생 정보:\n${meta}\n\n활동 핵심 요약:\n${activity}\n\n출력: 위 정보를 바탕으로 해당 과목의 세특 문장을 작성하라.`;
  }

  async function generate() {
    const accessCode = el.accessCode?.value?.trim() || '';
    const model = el.model.value;
    if (!accessCode) {
      alert('접속 코드를 입력해주세요.');
      el.accessCode.focus();
      return;
    }
    if (!el.activity.value.trim()) {
      alert('활동 내용을 입력해주세요.');
      el.activity.focus();
      return;
    }

    saveState();
    setBusy(true);
    const courseCommon = getCourseCommon();
    el.output.value = courseCommon ? `${courseCommon} ` : '';

    controller = new AbortController();
    const { signal } = controller;

    const payload = {
      model,
      messages: [
        { role: 'system', content: 'You are a helpful assistant for writing Korean school report comments (세특). Use concise, objective teacher voice, 5-8 sentences, 450-700 chars.' },
        { role: 'user', content: buildPrompt() },
      ],
      stream: true,
    };

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Access-Code': accessCode,
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (!res.ok || !res.body) {
        const text = await res.text();
        throw new Error(`OpenAI API 오류: ${res.status} ${text}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;
          const data = trimmed.replace(/^data:\s*/, '');
          if (data === '[DONE]') { continue; }
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) {
              el.output.value += delta;
              el.output.scrollTop = el.output.scrollHeight;
            }
          } catch (e) {
            // skip parse errors on keep-alive lines
          }
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        el.status.textContent = '중지됨';
      } else {
        console.error(err);
        alert(err.message || '생성 중 오류가 발생했습니다.');
      }
    } finally {
      setBusy(false);
      controller = null;
      if (el.output.value) {
        el.copy.disabled = false;
        el.download.disabled = false;
      }
    }
  }

  function stop() {
    if (controller) controller.abort();
  }

  async function copyOut() {
    if (!el.output.value) return;
    await navigator.clipboard.writeText(el.output.value);
    el.status.textContent = '복사됨';
    setTimeout(() => { el.status.textContent = ''; }, 1500);
  }

  function downloadOut() {
    if (!el.output.value) return;
    const blob = new Blob([el.output.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const name = `${el.student.value || 'student'}-${el.subject.value || 'subject'}-세특.txt`;
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function clearAll() {
    Object.values(el).forEach((node) => {
      if (!node) return;
      if (node === el.model) return; // keep default model
      if ('value' in node && node.id !== 'model') node.value = '';
    });
    el.output.value = '';
    el.copy.disabled = true;
    el.download.disabled = true;
    el.status.textContent = '';
    saveState();
  }

  // Events
  el.generate.addEventListener('click', generate);
  el.stop.addEventListener('click', stop);
  el.copy.addEventListener('click', copyOut);
  el.download.addEventListener('click', downloadOut);
  el.clearAll.addEventListener('click', clearAll);

  ['accessCode','school','classno','student','subject','course','charlimit','activity'].forEach((id) => {
    el[id]?.addEventListener('change', saveState);
    el[id]?.addEventListener('input', saveState);
  });

  // Init
  loadState();
})();


