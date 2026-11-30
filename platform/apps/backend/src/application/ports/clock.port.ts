/** Application ports: everything use cases need from the outside world, framework-free. */

export interface Clock {
  now(): Date;
  /** YYYY-MM-DD in the business timezone */
  today(): string;
}
