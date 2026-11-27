'use strict';

const Quiz = (() => {
  function shuffle(items, random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  class Session {
    constructor(words, total, random = Math.random) {
      const meanings = [...new Set(words.map(word => word.meaning))];
      if (meanings.length < 4 || !Number.isInteger(total) || total < 1 || total > words.length) {
        throw new RangeError('单词数或词库不符合练习要求');
      }
      this.total = total;
      this.meanings = meanings;
      this.random = random;
      this.beginRound(shuffle(words, random).slice(0, total));
      this.round = 1;
    }

    beginRound(queue) {
      this.queue = queue;
      this.position = 0;
      this.missed = [];
      this.prepareQuestion();
    }

    prepareQuestion() {
      this.current = this.queue[this.position];
      const correct = this.current.meaning;
      const alternatives = shuffle(this.meanings.filter(meaning => meaning !== correct), this.random);
      this.options = shuffle([correct, ...alternatives.slice(0, 3)], this.random);
      this.rejected = new Set();
      this.result = null;
    }

    answer(index) {
      if (this.done || this.result || !Number.isInteger(index) ||
          index < 0 || index >= this.options.length || this.rejected.has(index)) return null;
      if (this.options[index] === this.current.meaning) {
        this.result = 'correct';
      } else {
        this.rejected.add(index);
        if (this.rejected.size === 1) return 'retry';
        this.missed.push(this.current);
        this.result = 'missed';
      }
      return this.result;
    }

    advance() {
      if (this.done || !this.result) return;
      this.position++;
      if (this.position < this.queue.length) {
        this.prepareQuestion();
      } else if (this.missed.length) {
        this.round++;
        this.beginRound(shuffle(this.missed, this.random));
      } else {
        this.done = true;
      }
    }
  }

  return { Session };
})();

if (typeof module !== 'undefined') module.exports = Quiz;
