import { Observable, from } from 'rxjs';
import { tap, finalize, mergeMap } from 'rxjs/operators';

export const createSpinner = (text: string) => {
  let oraInstance: any = null;

  const start = async () => {
    try {
      const ora = (await import('ora')).default;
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

  return from(spinner.start()).pipe(
    mergeMap(() =>
      operation.pipe(
        tap({
          next: () => spinner.succeed(),
          error: (err) => spinner.fail(String(err)),
        }),
      ),
    ),
    finalize(() => {
      /* ensure cleanup */
    }),
  );
};
