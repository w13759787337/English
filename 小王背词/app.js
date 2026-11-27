'use strict';

const $ = id => document.getElementById(id);
const home = $('home');
const practice = $('practice');
const complete = $('complete');
const count = $('word-count');
const libraries = $('libraries');
let library = WordBanks[0];
let session;
let transition;

for (const bank of WordBanks) {
  const label = document.createElement('label');
  label.className = 'library';
  label.innerHTML = '<input type="radio" name="library"><span class="library-content"><span class="library-tag"></span><strong></strong><small></small></span>';
  const radio = label.querySelector('input');
  radio.value = bank.tag;
  radio.checked = bank === library;
  label.querySelector('.library-tag').textContent = bank.tag;
  label.querySelector('strong').textContent = bank.name;
  label.querySelector('small').textContent = `${bank.words.length} 个单词`;
  radio.addEventListener('change', () => {
    library = bank;
    syncLimit();
  });
  libraries.append(label);
}

function syncLimit() {
  count.max = library.words.length;
  if (count.valueAsNumber > Number(count.max)) count.value = count.max;
  $('count-note').textContent = `可选 1–${count.max} 个`;
}

function show(screen) {
  for (const section of [home, practice, complete]) section.hidden = section !== screen;
}

function goHome() {
  clearTimeout(transition);
  session = null;
  show(home);
  $('home-button').focus();
}

function exitPractice() {
  if (!session || session.done || window.confirm('返回词库将结束本次练习。确定返回？')) goHome();
}

function renderQuestion() {
  const roundSize = session.queue.length;
  const questionNumber = session.position + 1;
  $('round-label').textContent = session.round === 1
    ? `${library.name} · 首轮`
    : `${library.name} · 错词复习第 ${session.round - 1} 轮`;
  $('progress-label').textContent = `第 ${questionNumber} / ${roundSize} 题`;
  $('progress').max = roundSize;
  $('progress').value = session.position;
  $('word').textContent = session.current.word;
  $('feedback').textContent = '';
  $('feedback').classList.remove('success');
  $('options').replaceChildren(...session.options.map((meaning, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    const key = document.createElement('span');
    key.className = 'option-key';
    key.setAttribute('aria-hidden', 'true');
    key.textContent = index + 1;
    button.append(key, document.createTextNode(meaning));
    button.addEventListener('click', () => choose(index));
    return button;
  }));
  $('word').focus();
}

function choose(index) {
  const result = session.answer(index);
  if (!result) return;
  const buttons = [...$('options').children];
  const feedback = $('feedback');
  const rejected = session.rejected.has(index);
  if (rejected) {
    buttons[index].classList.add('wrong');
    buttons[index].disabled = true;
  }
  if (result === 'retry') {
    feedback.textContent = '答错了，还有一次机会。';
    buttons.find(button => !button.disabled).focus();
    return;
  }
  buttons.forEach(button => { button.disabled = true; });
  buttons[session.options.indexOf(session.current.meaning)].classList.add('right');
  const correct = result === 'correct';
  feedback.classList.toggle('success', correct);
  feedback.textContent = correct ? '回答正确！' : `正确释义：${session.current.meaning}。已加入下一轮复习。`;
  $('progress').value = session.position + 1;
  transition = setTimeout(() => {
    session.advance();
    if (session.done) {
      $('complete-summary').textContent = `${library.name}的本次练习已全部完成。`;
      $('total-stat').textContent = session.total;
      $('review-stat').textContent = session.round - 1;
      show(complete);
      $('complete-title').focus();
    } else {
      renderQuestion();
    }
  }, correct ? 480 : 1550);
}

$('setup').addEventListener('submit', event => {
  event.preventDefault();
  const total = count.valueAsNumber;
  if (!count.reportValidity()) return;
  session = new Quiz.Session(library.words, total);
  show(practice);
  renderQuestion();
});

document.addEventListener('keydown', event => {
  if (practice.hidden || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (/^[1-4]$/.test(event.key)) {
    event.preventDefault();
    choose(Number(event.key) - 1);
  }
});

$('home-button').addEventListener('click', exitPractice);
$('exit-button').addEventListener('click', exitPractice);
$('again-button').addEventListener('click', goHome);
syncLimit();
