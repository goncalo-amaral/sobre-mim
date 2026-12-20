/** Erros com significado HTTP, tratados no fim da API. */
export class HttpError extends Error {
  /** @param {number} status @param {string} message @param {object} [extra] */
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export class VersionConflictError extends HttpError {
  constructor(current) {
    super(409, 'Os dados foram alterados entretanto. Recarrega para veres a versão atual.', {
      currentVersion: current,
    });
  }
}

export class ValidationError extends HttpError {
  constructor(errors) {
    super(400, 'Dados inválidos', { details: errors });
  }
}

export const notFound = () => new HttpError(404, 'Não encontrado');
