import crypto from 'node:crypto';

/** Id aleatório de 16 caracteres hexadecimais (media, mensagens, ficheiros gerados). */
export const randomId = () => crypto.randomBytes(8).toString('hex');

/** Hash curto (12) de um conteúdo, para nomes de ficheiros gerados. */
export const shortHash = (data) =>
  crypto.createHash('sha256').update(data).digest('hex').slice(0, 12);

/** Data-hora compacta para nomes de ficheiros: 20261220T101112345Z */
export const stamp = (d = new Date()) => d.toISOString().replace(/[-:.]/g, '');
