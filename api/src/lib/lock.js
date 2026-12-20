/** Lock simples em memória: serializa as escritas em data/ (um só processo escreve). */
export function createLock() {
  let tail = Promise.resolve();
  /**
   * @template T
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  return function withLock(fn) {
    const run = tail.then(fn, fn);
    tail = run.catch(() => {});
    return run;
  };
}
