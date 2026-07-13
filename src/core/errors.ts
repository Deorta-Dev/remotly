export class RemotlyError extends Error {
  public readonly code: number;

  constructor(message: string, code: number = 1) {
    super(message);
    this.name = 'RemotlyError';
    this.code = code;
  }
}

export class ConfigError extends RemotlyError {
  constructor(message: string) {
    super(message, 2);
    this.name = 'ConfigError';
  }
}

export class ConnectionError extends RemotlyError {
  constructor(message: string) {
    super(message, 3);
    this.name = 'ConnectionError';
  }
}

export class BuildError extends RemotlyError {
  constructor(message: string) {
    super(message, 4);
    this.name = 'BuildError';
  }
}

export class TransportError extends RemotlyError {
  constructor(message: string) {
    super(message, 5);
    this.name = 'TransportError';
  }
}

export class ServiceError extends RemotlyError {
  constructor(message: string) {
    super(message, 6);
    this.name = 'ServiceError';
  }
}

export class ScannerError extends RemotlyError {
  constructor(message: string) {
    super(message, 7);
    this.name = 'ScannerError';
  }
}

export class SecretsError extends RemotlyError {
  constructor(message: string) {
    super(message, 8);
    this.name = 'SecretsError';
  }
}

export const isRemotlyError = (error: unknown): error is RemotlyError => {
  return error instanceof RemotlyError;
};

export const toError = (error: unknown): Error => {
  if (error instanceof Error) return error;
  return new Error(String(error));
};
