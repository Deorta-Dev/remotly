import { Observable } from 'rxjs';
import { tap, finalize } from 'rxjs/operators';

export const createSpinner = (text: string) => {
  let oraInstance: any = null;

  const start = () => {
    try {
      const ora = require('ora');
      oraInstance = ora({ text, spinner: 'dots' }).start();
    } catch {
      console.log(`${text}...`);
    }
  };

  const succeed = (msg?: string) => {
    if (oraInstance) {
      oraInstance.succeed(msg ?? text);
    } else {
      console.log(`✓ ${msg ?? text}`);
    }
  };

  const fail = (msg?: string) => {
    if (oraInstance) {
      oraInstance.fail(msg ?? text);
    } else {
      console.log(`✗ ${msg ?? text}`);
    }
  };

  const update = (newText: string) => {
    if (oraInstance) {
      oraInstance.text = newText;
    }
  };

  return { start, succeed, fail, update };
};

export const withSpinner = <T>(
  text: string,
  operation: Observable<T>,
): Observable<T> => {
  const spinner = createSpinner(text);
  spinner.start();

  return operation.pipe(
    tap({
      next: () => spinner.succeed(),
      error: (err) => spinner.fail(String(err)),
    }),
    finalize(() => {
      /* ensure cleanup */
    }),
  );
};
