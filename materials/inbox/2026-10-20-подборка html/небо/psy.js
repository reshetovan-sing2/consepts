/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

/* ---------- шапка ---------- */
const header = document.getElementById('header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- мобильное меню ---------- */
const navToggle = document.getElementById('navToggle');
if (navToggle) {
  const syncNavOpen = () => document.body.classList.toggle('nav-open', navToggle.checked);
  navToggle.addEventListener('change', syncNavOpen);
  document.querySelectorAll('.nav a').forEach(link => {
    link.addEventListener('click', () => {
      navToggle.checked = false;
      syncNavOpen();
    });
  });
}

/* ---------- FAQ ---------- */
document.querySelectorAll('.faq__q').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq__item');
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq__item').forEach(i => i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
  });
});

/* ---------- подсветка карточек за курсором ---------- */
document.querySelectorAll('.svc').forEach(card => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

/* ---------- форма ---------- */
const form = document.getElementById('form');
const ok = document.getElementById('ok');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('name');
  const contact = document.getElementById('contact');
  const format = document.getElementById('format');
  let valid = true;

  [name, contact, format].forEach(f => {
    f.style.borderBottomColor = '';
    if (!f.value.trim()) {
      f.style.borderBottomColor = '#d98a8a';
      valid = false;
    }
  });
  if (!valid) return;

  form.querySelector('.form__body').style.display = 'none';
  ok.classList.add('show');
});

/* ---------- С чем работаю: данные о состояниях ---------- */
const STATES = {
  anxiety: {
    title: 'Тревога',
    desc: 'Постоянное напряжение и ожидание плохого. Сложно расслабиться даже тогда, когда всё в порядке.',
    ways: [
      'Дыхательные практики и техники заземления',
      'Работа с тревожными мыслями в КПТ',
      'Постепенное снижение избегания',
      'Навык переносить неопределённость'
    ]
  },
  panic: {
    title: 'Панические атаки',
    desc: 'Внезапные приступы сильного страха с телесными симптомами: сердцебиение, нехватка воздуха, ощущение потери контроля.',
    ways: [
      'Понимание механизма паники — это уже половина работы',
      'Телесные техники для остановки приступа',
      'Работа с катастрофическими мыслями',
      'Постепенное возвращение в ситуации, которых вы избегаете'
    ]
  },
  burnout: {
    title: 'Выгорание',
    desc: 'Истощение, цинизм и ощущение, что силы закончились — при том, что отдых не помогает.',
    ways: [
      'Восстановление режима сна и отдыха',
      'Разделение «устал» и «не хочу»',
      'Работа с долженствованиями и перфекционизмом',
      'Возвращение опоры на собственные желания'
    ]
  },
  relations: {
    title: 'Сложности в отношениях',
    desc: 'Ссоры по кругу, ощущение, что вас не слышат, или страх близости — и одновременно потребность в ней.',
    ways: [
      'Разбор повторяющихся сценариев',
      'Навыки говорить о своих чувствах без обвинений',
      'Работа с привязанностью',
      'Прояснение границ и ожиданий'
    ]
  },
  emptiness: {
    title: 'Чувство пустоты',
    desc: 'Всё как будто по инерции: нет желаний, интереса, вкуса к жизни. Часто — спутник депрессивных состояний.',
    ways: [
      'Возвращение контакта с телом и ощущениями',
      'Малые шаги, которые возвращают интерес',
      'Разбор того, что когда-то радовало и почему ушло',
      'При необходимости — консультация психиатра'
    ]
  },
  selfesteem: {
    title: 'Низкая самооценка',
    desc: 'Внутренний критик громче всех. Успехи обесцениваются, ошибки — помнятся годами.',
    ways: [
      'Работа с внутренним критиком и его истоками',
      'Отслеживание автоматических мыслей о себе',
      'Развитие поддерживающего внутреннего голоса',
      'Практика опоры на факты, а не на чувства'
    ]
  },
  boundaries: {
    title: 'Границы',
    desc: 'Сложно сказать «нет», вы перегружены чужими просьбами и потом злитесь — на себя или на других.',
    ways: [
      'Понимание, где проходят ваши границы',
      'Формулировки отказа без чувства вины',
      'Работа со страхом отвержения',
      'Практика малых «нет» в безопасной среде'
    ]
  },
  procrastination: {
    title: 'Прокрастинация',
    desc: 'Откладывание важного до последнего, за которым часто стоит страх не справиться или сделать плохо.',
    ways: [
      'Разбор, чего именно вы избегаете',
      'Работа с перфекционизмом',
      'Метод маленьких шагов и тайм-боксинга',
      'Снижение планки «идеального результата»'
    ]
  },
  grief: {
    title: 'Утрата и горе',
    desc: 'Потеря близкого, отношений, работы или здоровья — боль, которую не получается просто «пережить и забыть».',
    ways: [
      'Проживание стадий горевания без давления сроков',
      'Разрешение себе чувствовать всё, что чувствуется',
      'Сохранение связи с утраченным без застревания',
      'Возвращение к жизни в вашем темпе'
    ]
  },
  crisis: {
    title: 'Кризис',
    desc: 'Точка, в которой старая жизнь больше не работает, а новая ещё не началась. Тревожно и неясно.',
    ways: [
      'Разбор того, что привело к этой точке',
      'Опора на устойчивое и ресурсное',
      'Прояснение ценностей и желаний',
      'Постепенное выстраивание нового маршрута'
    ]
  },
  fatigue: {
    title: 'Постоянная усталость',
    desc: 'Просыпаетесь уже уставшим. Отдых не восстанавливает, а дела копятся.',
    ways: [
      'Проверка сна, питания и физической активности',
      'Различение физической и эмоциональной усталости',
      'Работа с «надо» и чувством вины за отдых',
      'При необходимости — обследование у врача'
    ]
  },
  fear: {
    title: 'Страх ошибки',
    desc: 'Лучше не делать, чем сделать неправильно. Решения откладываются, возможности упускаются.',
    ways: [
      'Работа с установками «ошибаться нельзя»',
      'Разделение ошибки и личности',
      'Практика решений с малой ставкой',
      'Развитие толерантности к неопределённости'
    ]
  },
  loneliness: {
    title: 'Одиночество',
    desc: 'Много людей вокруг — и ни с кем не близко. Или наоборот: пустая квартира и ощущение, что это навсегда.',
    ways: [
      'Разбор, что мешает сближаться',
      'Работа со страхом отвержения и стыда',
      'Возвращение контакта с собой',
      'Поиск сред, где близость возможна'
    ]
  },
  parents: {
    title: 'Отношения с родителями',
    desc: 'Взрослая жизнь — а в присутствии родителей снова 15 лет. Вина, обида, невозможность выстроить дистанцию.',
    ways: [
      'Разбор семейных ролей и сценариев',
      'Сепарация без разрыва отношений',
      'Работа с обидой и ожиданиями',
      'Формулировка новых правил взаимодействия'
    ]
  },
  depression: {
    title: 'Депрессивное состояние',
    desc: 'Подавленность, апатия, отсутствие сил и радости. Мир теряет краски, а простые дела кажутся неподъёмными.',
    ways: [
      'Оценка тяжести состояния, при необходимости — консультация психиатра',
      'Возвращение режима сна, движения и питания',
      'Работа с негативными мыслями о себе и мире',
      'Маленькие шаги, возвращающие активность'
    ]
  },
  meaning: {
    title: 'Потеря смысла',
    desc: 'Внешне всё в порядке, но внутри — «а зачем?». Прежние цели больше не зажигают, а новых не видно.',
    ways: [
      'Разбор ценностей и того, что действительно важно',
      'Работа с экзистенциальными вопросами',
      'Отделение своих желаний от навязанных',
      'Поиск опор и новых ориентиров'
    ]
  },
  trauma: {
    title: 'Травма',
    desc: 'Событие, которое продолжает влиять на жизнь спустя годы: флешбэки, напряжение, избегание, недоверие к миру.',
    ways: [
      'Безопасный темп — никакого «расскажите всё сразу»',
      'Работа с телесными реакциями и заземлением',
      'Постепенная переработка травматического опыта',
      'Возвращение ощущения контроля над жизнью'
    ]
  },
  anger: {
    title: 'Гнев',
    desc: 'Вспышки, о которых потом жалеете. Или — постоянно подавленная злость, которая отравляет изнутри.',
    ways: [
      'Понимание, что стоит за гневом',
      'Экологичные способы выражать злость',
      'Работа с телом и напряжением',
      'Различение здоровой агрессии и разрушительной'
    ]
  },
  jealousy: {
    title: 'Ревность',
    desc: 'Постоянный страх потерять близкого, подозрения, проверки. Мучительно — и для вас, и для партнёра.',
    ways: [
      'Разбор корней ревности — часто они в детском опыте',
      'Работа с тревожной привязанностью',
      'Отделение фактов от фантазий',
      'Восстановление доверия — к себе и партнёру'
    ]
  },
  divorce: {
    title: 'Развод',
    desc: 'Конец отношений, в которые было вложено много. Боль, вина, злость и страх перед новой жизнью.',
    ways: [
      'Проживание утраты без обесценивания',
      'Работа с чувством вины и обиды',
      'Поддержка в период юридических и бытовых решений',
      'Медленное возвращение себя'
    ]
  },
  psychosomatic: {
    title: 'Психосоматика',
    desc: 'Тело реагирует раньше слов: головные боли, спазмы, проблемы с ЖКТ, когда «всё в порядке».',
    ways: [
      'Совместно с врачами — исключение органических причин',
      'Работа с телесными симптомами как сигналами',
      'Разбор подавленных эмоций',
      'Навыки замечать напряжение до того, как оно станет болью'
    ]
  },
  insomnia: {
    title: 'Бессонница',
    desc: 'Засыпание растягивается на часы, ночные пробуждения, утренняя разбитость. Круг замыкается.',
    ways: [
      'Гигиена сна: режим, свет, кофеин',
      'Работа с тревожными мыслями перед сном',
      'Отвязка кровати от «места борьбы за сон»',
      'При необходимости — консультация сомнолога'
    ]
  },
  addiction: {
    title: 'Зависимое поведение',
    desc: 'Еда, алкоголь, соцсети, работа, отношения — то, что на время снимает напряжение, но забирает всё больше.',
    ways: [
      'Понимание, от чего именно «уводит» зависимость',
      'Работа с триггерами и срывами',
      'Развитие альтернативных способов справляться',
      'При необходимости — совместная работа с профильными специалистами'
    ]
  },
  adaptation: {
    title: 'Переезд и адаптация',
    desc: 'Новая страна или город, новый язык, потеря привычной опоры. Даже желанный переезд может быть тяжёлым.',
    ways: [
      'Проживание «культурного шока» без обесценивания',
      'Возвращение опоры в новой среде',
      'Работа с идентичностью и «кто я теперь»',
      'Поддержка в построении связей'
    ]
  }
};

const infoBox = document.getElementById('checkInfo');
const chips = document.querySelectorAll('.chip[data-state]');

/* Плавный скролл к элементу с учётом фиксированной шапки */
function scrollToElement(el, offset = 90){
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: 'smooth' });
}

function renderState(key) {
  const s = STATES[key];
  if (!s) return;
  infoBox.innerHTML = `
    <span class="check__info-tag">Состояние</span>
    <h3 class="check__info-title">${s.title}</h3>
    <p class="check__info-desc">${s.desc}</p>
    <span class="check__info-tag">С чем можно работать</span>
    <ul class="check__info-ways">
      ${s.ways.map(w => `<li>${w}</li>`).join('')}
    </ul>
  `;
  infoBox.classList.remove('updated');
  void infoBox.offsetWidth;
  infoBox.classList.add('updated');
}

chips.forEach(chip => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.state;
    const isActive = chip.classList.contains('is-active');

    chips.forEach(c => c.classList.remove('is-active'));

    if (isActive) {
      infoBox.innerHTML = `
        <div class="check__info-empty">Нажмите на то, что откликается — я коротко расскажу, как это проявляется и с чем можно работать.</div>
      `;
      infoBox.classList.remove('updated');
      void infoBox.offsetWidth;
      infoBox.classList.add('updated');
      return;
    }

    chip.classList.add('is-active');
    renderState(key);

    // В мобильной версии плавно скроллим к карточке с описанием
    if (window.matchMedia('(max-width: 1024px)').matches) {
      scrollToElement(infoBox, 90);
    }
  });
});

/* ---------- параллакс акварельных пятен ---------- */
const blobs = document.querySelectorAll('.blob--float, .blob--float-slow');
let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    blobs.forEach((b, i) => {
      const speed = (i % 3 + 1) * 0.018;
      b.style.marginTop = `${-y * speed}px`;
    });
    ticking = false;
  });
}, { passive: true });

/* ---------- мини-тест (с возвратом к предыдущим вопросам) ---------- */
(function(){
  const QUIZ = [
    { q: 'Как часто вы чувствуете тревогу, подавленность или тоску?',
      a: [{t:'Редко или никогда'}, {t:'Периодически, из-за конкретных проблем'}, {t:'Постоянно, это стало фоном жизни'}] },
    { q: 'Справляетесь ли вы с повседневными делами и работой?',
      a: [{t:'Да, продуктивность в норме'}, {t:'С трудом, приходится себя заставлять'}, {t:'Нет, совсем нет сил, всё валится из рук'}] },
    { q: 'Заметили ли вы проблемы со сном, аппетитом или упадок сил?',
      a: [{t:'Нет, соматических изменений нет'}, {t:'Бывают сбои, но они быстро проходят'}, {t:'Да, сон нарушен / аппетит изменился / чувствую истощение'}] },
    { q: 'Изменились ли ваши отношения с окружающими?',
      a: [{t:'Нет, всё как обычно'}, {t:'Стал(а) более раздражительным(ой), чаще конфликтую'}, {t:'Избегаю общения, полностью изолируюсь от людей'}] },
    { q: 'Помогают ли вам привычные способы отдыха и хобби?',
      a: [{t:'Да, отлично восстанавливают силы'}, {t:'Помогают, но лишь на короткое время'}, {t:'Нет, любимые дела больше вообще не радуют'}] },
    { q: 'Есть ли у вас тяжелая ситуация, которую не получается пережить?',
      a: [{t:'Нет, сейчас стабильный период'}, {t:'Есть трудности, но я справляюсь сам(а) или с близкими'}, {t:'Да, я застрял(а) в кризисе (потеря, разрыв) и не вижу выхода'}] }
  ];

  const RESULTS = [
    { tag: 'Помощь не требуется',
      title: 'Вы успешно справляетесь со стрессом',
      text: 'Судя по ответам, у вас есть внутренние ресурсы и опора, чтобы проходить трудности самостоятельно. Если в будущем что-то изменится или просто захочется поговорить, я рядом.' },
    { tag: 'Консультация полезна',
      title: 'Вы в стрессе — терапия поможет не дойти до выгорания',
      text: 'Похоже, нагрузка уже заметна и отнимает силы. Несколько сессий с психологом помогут разобраться в происходящем и вернуть ресурс, пока ситуация не стала тяжелее.' },
    { tag: 'Терапия рекомендована',
      title: 'Внутренние ресурсы исчерпаны, стоит обратиться к специалисту',
      text: 'Судя по ответам, вы давно держите много на себе. Обратиться к специалисту сейчас — не «сдаваться», а дать себе поддержку. Первый шаг — бесплатное знакомство на 20 минут.' }
  ];

  const body     = document.getElementById('quizBody');
  const counter  = document.getElementById('quizCounter');
  const question = document.getElementById('quizQuestion');
  const optsBox  = document.getElementById('quizOpts');
  const progress = document.getElementById('quizProgress');
  const result   = document.getElementById('quizResult');
  const resultTag   = document.getElementById('quizResultTag');
  const resultTitle = document.getElementById('quizResultTitle');
  const resultText  = document.getElementById('quizResultText');
  const restart  = document.getElementById('quizRestart');
  const nav      = document.getElementById('quizNav');
  const backBtn  = document.getElementById('quizBack');

  let step = 0;
  const answers = new Array(QUIZ.length).fill(null);

  function render(){
    const item = QUIZ[step];
    counter.textContent = `Вопрос ${step + 1} из ${QUIZ.length}`;
    question.textContent = item.q;
    progress.style.width = ((step) / QUIZ.length) * 100 + '%';

    optsBox.innerHTML = '';
    item.a.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz__opt' + (answers[step] === i ? ' is-chosen' : '');
      btn.innerHTML = `${opt.t}<span class="quiz__opt-arrow">→</span>`;
      btn.addEventListener('click', () => choose(i));
      optsBox.appendChild(btn);
    });

    nav.classList.toggle('is-hidden', step === 0);
  }

  function choose(i){
    answers[step] = i;
    if (step < QUIZ.length - 1) {
      step++;
      render();
    } else {
      finish();
    }
  }

  function finish(){
    progress.style.width = '100%';
    // считаем, каких ответов (А/Б/В — индексы 0/1/2) больше всего
    const counts = [0, 0, 0];
    answers.forEach(a => { if (a !== null) counts[a]++; });
    let resIndex = 0;
    for (let i = 1; i < counts.length; i++) {
      // при равенстве голосов выбираем более "тревожный" вариант —
      // это безопаснее для темы теста, чем недооценить состояние
      if (counts[i] >= counts[resIndex]) resIndex = i;
    }
    const res = RESULTS[resIndex];
    resultTag.textContent = res.tag;
    resultTitle.textContent = res.title;
    resultText.textContent = res.text;
    body.style.display = 'none';
    result.classList.add('show');
  }

  function reset(){
    step = 0;
    answers.fill(null);
    result.classList.remove('show');
    body.style.display = 'block';
    progress.style.width = '0%';
    render();
  }

  backBtn.addEventListener('click', () => {
    if (step > 0) {
      step--;
      render();
    }
  });

  restart.addEventListener('click', reset);

  if (body) render();
})();

/* ---------- вертикальный таймлайн в блоке "Как проходит работа" ----------
   Заполнение линии идёт за "ведущей линией" в районе 60–68% высоты окна —
   так последний шаг активируется, когда он ещё хорошо виден. */
(function initTimeline(){
  const container = document.getElementById('stepsTimeline');
  if (!container) return;
  const line = container.querySelector('.steps__line');
  const fill = container.querySelector('.steps__fill');
  const steps = container.querySelectorAll('.step');
  if (!steps.length || !line || !fill) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function update(){
    const cRect = container.getBoundingClientRect();
    const firstDot = steps[0].querySelector('.step__dot');
    const lastDot = steps[steps.length - 1].querySelector('.step__dot');
    if (!firstDot || !lastDot) return;

    const fRect = firstDot.getBoundingClientRect();
    const lRect = lastDot.getBoundingClientRect();

    const lineTop = fRect.top + fRect.height / 2 - cRect.top;
    const lineBottom = lRect.top + lRect.height / 2 - cRect.top;
    const lineHeight = Math.max(0, lineBottom - lineTop);

    line.style.top = lineTop + 'px';
    line.style.height = lineHeight + 'px';

    // Ведущая линия: точка в окне, до которой «дотянулось» заполнение.
    // На коротких экранах берём чуть ниже, чтобы успевать догонять контент.
    const vh = window.innerHeight;
    const leadViewportY = vh * (vh < 800 ? 0.68 : 0.6);

    let fillH;
    if (reduceMotion) {
      fillH = lineHeight;
    } else {
      const leadContainerY = leadViewportY - cRect.top;
      fillH = Math.max(0, Math.min(lineHeight, leadContainerY - lineTop));
    }

    fill.style.top = lineTop + 'px';
    fill.style.height = fillH + 'px';

    steps.forEach(step => {
      const dot = step.querySelector('.step__dot');
      if (!dot) return;
      const dRect = dot.getBoundingClientRect();
      const dCenter = dRect.top + dRect.height / 2;
      step.classList.toggle('is-visible', dCenter <= leadViewportY + 6);
    });
  }

  let raf = false;
  function onScrollUpdate(){
    if (raf) return;
    raf = true;
    requestAnimationFrame(() => { update(); raf = false; });
  }

  window.addEventListener('scroll', onScrollUpdate, {passive: true});
  window.addEventListener('resize', update);
  window.addEventListener('load', update);

  requestAnimationFrame(update);
})();


/* ---------- «показать ещё» в блоке «С чем работаю» ---------- */
(function initCheckMore(){
  const cloud = document.getElementById('checkCloud');
  const more  = document.getElementById('checkMore');
  if (!cloud || !more) return;

  more.addEventListener('click', () => {
    const expanded = cloud.classList.toggle('is-expanded');
    more.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    more.textContent = expanded ? 'свернуть' : 'показать ещё';
  });
})();


/* ---------- слайдер отзывов ---------- */
(function initReviewsSlider(){
  const track = document.getElementById('reviewsTrack');
  const prev = document.getElementById('reviewsPrev');
  const next = document.getElementById('reviewsNext');
  if (!track || !prev || !next) return;

  function cardStep(){
    const card = track.querySelector('.review');
    if (!card) return 400;
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap) || 24;
    return card.offsetWidth + gap;
  }

  prev.addEventListener('click', () => {
    track.scrollBy({ left: -cardStep(), behavior: 'smooth' });
  });

  next.addEventListener('click', () => {
    track.scrollBy({ left: cardStep(), behavior: 'smooth' });
  });

  function updateNavState(){
    const maxScroll = track.scrollWidth - track.clientWidth;
    prev.disabled = track.scrollLeft <= 6;
    next.disabled = track.scrollLeft >= maxScroll - 6;
  }

  track.addEventListener('scroll', () => {
    requestAnimationFrame(updateNavState);
  }, { passive: true });

  window.addEventListener('resize', updateNavState);
  window.addEventListener('load', updateNavState);
  updateNavState();
})();