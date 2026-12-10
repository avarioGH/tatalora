import { EventEmitter2 } from 'eventemitter2';

export { EventEmitter2 };

export const OnEvent =
  (
    _event?: string | symbol | Array<string | symbol>,
    _options?: any,
  ): MethodDecorator =>
  (_target, _propertyKey, descriptor) =>
    descriptor;

export class EventEmitterModule {
  static forRoot(_options?: any) {
    return {
      module: EventEmitterModule,
      providers: [{ provide: EventEmitter2, useValue: new EventEmitter2() }],
      exports: [EventEmitter2],
    };
  }
}
