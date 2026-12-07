/** Thrown by engine reducers to reject an action. The state is left untouched. */
export class ActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ActionError';
  }
}

export function reject(message: string): never {
  throw new ActionError(message);
}
