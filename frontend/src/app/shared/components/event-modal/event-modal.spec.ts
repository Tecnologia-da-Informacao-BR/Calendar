import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { EventModalComponent, type EventFormValue } from './event-modal';

describe('EventModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventModalComponent],
    }).compileComponents();
  });

  afterEach(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });

  function mockScrollIntoView() {
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    const calls: Element[] = [];

    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value(this: Element) {
        calls.push(this);
      },
    });

    return {
      calls,
      restore() {
        if (original) {
          Object.defineProperty(Element.prototype, 'scrollIntoView', original);
        } else {
          Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
        }
      },
    };
  }

  function createComponent(open = false) {
    const fixture = TestBed.createComponent(EventModalComponent);
    fixture.componentRef.setInput('open', open);
    fixture.detectChanges();
    return fixture;
  }

  it('should not render the dialog while closed', () => {
    const fixture = createComponent();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should render every event field when open', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="dialog"]')).toBeTruthy();
    expect(element.querySelector('#event-title')).toBeTruthy();
    expect(element.querySelector('#event-start-date')).toBeTruthy();
    expect(element.querySelector('#event-start-time')).toBeTruthy();
    expect(element.querySelector('#event-end-date')).toBeTruthy();
    expect(element.querySelector('#event-end-time')).toBeTruthy();
    expect(element.querySelector('[role="switch"]')).toBeTruthy();
    expect(element.querySelector('#event-description')).toBeTruthy();
    expect(element.querySelector('#event-category')).toBeTruthy();
    expect(element.querySelector('#event-status')).toBeTruthy();
    expect(element.querySelector('#event-location')).toBeTruthy();
    expect(element.querySelector('#event-repeat')).toBeTruthy();
    expect(element.querySelector('#event-reminder')).toBeTruthy();
    expect(element.textContent).toContain('Salvar Evento');
    expect(element.textContent).toContain('Cancelar');
  });

  it('should expose accessible names for the time inputs and enough width for 12h/24h formats', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;
    const startTime = element.querySelector('#event-start-time') as HTMLInputElement;
    const endTime = element.querySelector('#event-end-time') as HTMLInputElement;

    expect(startTime.getAttribute('aria-label')).toBe('Horário de início');
    expect(endTime.getAttribute('aria-label')).toBe('Horário de término');
    expect(startTime.className).toContain('w-[120px]');
    expect(endTime.className).toContain('w-[120px]');
    expect(startTime.className).not.toContain('w-[96px]');
    expect(endTime.className).not.toContain('w-[96px]');
  });

  it('should start with the prototype default values', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;

    expect((element.querySelector('#event-category') as HTMLSelectElement).value).toBe('personal');
    expect((element.querySelector('#event-status') as HTMLSelectElement).value).toBe('scheduled');
    expect((element.querySelector('#event-repeat') as HTMLSelectElement).value).toBe('none');
    expect((element.querySelector('#event-reminder') as HTMLSelectElement).value).toBe('5');
    expect(element.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false');
  });

  it('should show inline required errors after an invalid submit', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;

    component.form.patchValue({
      title: '',
      startDate: '',
      startTime: '',
      endDate: '',
      endTime: '',
    });
    component.onSubmit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#event-title-error')).toBeTruthy();
    expect(element.querySelector('#event-start-date-error')).toBeTruthy();
    expect(element.querySelector('#event-start-time-error')).toBeTruthy();
    expect(element.querySelector('#event-end-date-error')).toBeTruthy();
    expect(element.querySelector('#event-end-time-error')).toBeTruthy();
  });

  it('should validate start date and start time independently', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;

    component.form.patchValue({
      title: 'Planejamento',
      startDate: '2026-10-24',
      startTime: '',
      endDate: '2026-10-24',
      endTime: '10:00',
    });
    component.onSubmit();
    fixture.detectChanges();

    const startDate = element.querySelector('#event-start-date') as HTMLInputElement;
    const startTime = element.querySelector('#event-start-time') as HTMLInputElement;

    expect(startDate.classList.contains('border-red-400')).toBe(false);
    expect(startTime.classList.contains('border-red-400')).toBe(true);
    expect(startDate.getAttribute('aria-invalid')).not.toBe('true');
    expect(startTime.getAttribute('aria-invalid')).toBe('true');
    expect(startDate.getAttribute('aria-describedby')).toBeNull();
    expect(startTime.getAttribute('aria-describedby')).toBe('event-start-time-error');
    expect(element.querySelector('#event-start-date-error')).toBeNull();
    expect(element.querySelector('#event-start-time-error')).toBeTruthy();
  });

  it('should reject a whitespace-only title with an inline error', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;

    component.form.patchValue({
      title: '   ',
      startDate: '2026-10-24',
      startTime: '09:00',
      endDate: '2026-10-24',
      endTime: '10:00',
    });
    component.onSubmit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#event-title-error')).toBeTruthy();
    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('should show an inline error when the end time is not after the start time', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;

    component.form.patchValue({
      title: 'Planejamento',
      startDate: '2026-10-24',
      startTime: '14:00',
      endDate: '2026-10-24',
      endTime: '13:00',
    });
    component.onSubmit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(component.form.hasError('endTimeBeforeStart')).toBe(true);
    expect(element.querySelector('#event-end-time-order-error')).toBeTruthy();
  });

  it('should reject equal start and end date/time', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;

    component.form.patchValue({
      title: 'Planejamento',
      startDate: '2026-10-24',
      startTime: '14:00',
      endDate: '2026-10-24',
      endTime: '14:00',
    });
    component.onSubmit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(component.form.hasError('endTimeBeforeStart')).toBe(true);
    expect(element.querySelector('#event-end-time-order-error')).toBeTruthy();
  });

  it('should accept an end date/time on a later day', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;
    const saved: EventFormValue[] = [];

    fixture.componentInstance.save.subscribe((value) => saved.push(value));

    component.form.patchValue({
      title: 'Planejamento',
      startDate: '2026-10-24',
      startTime: '14:00',
      endDate: '2026-10-25',
      endTime: '10:00',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(saved).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should emit the normalized values and close when the form is valid', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;
    const saved: EventFormValue[] = [];

    fixture.componentInstance.save.subscribe((value) => saved.push(value));

    component.form.setValue({
      title: '  Planejamento  ',
      startDate: '2026-10-24',
      startTime: '09:00',
      endDate: '2026-10-24',
      endTime: '10:00',
      allDay: false,
      description: '  Revisar metas  ',
      category: 'work',
      status: 'scheduled',
      location: '  Sala 1  ',
      repeat: 'weekly',
      reminder: '30',
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(saved).toHaveLength(1);
    expect(saved[0]).toEqual({
      title: 'Planejamento',
      startDate: '2026-10-24',
      startTime: '09:00',
      endDate: '2026-10-24',
      endTime: '10:00',
      allDay: false,
      description: 'Revisar metas',
      category: 'work',
      status: 'scheduled',
      location: 'Sala 1',
      repeat: 'weekly',
      reminder: '30',
    });
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should disable time inputs and allow saving an all-day event without times', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const switchButton = element.querySelector('[role="switch"]') as HTMLButtonElement;
    const startTime = element.querySelector('#event-start-time') as HTMLInputElement;
    const endTime = element.querySelector('#event-end-time') as HTMLInputElement;
    const saved: EventFormValue[] = [];

    fixture.componentInstance.save.subscribe((value) => saved.push(value));

    expect(switchButton.getAttribute('aria-checked')).toBe('false');
    expect(startTime.disabled).toBe(false);
    expect(endTime.disabled).toBe(false);

    switchButton.click();
    fixture.detectChanges();

    expect(switchButton.getAttribute('aria-checked')).toBe('true');
    expect(startTime.disabled).toBe(true);
    expect(endTime.disabled).toBe(true);

    component.form.patchValue({
      title: 'Feriado',
      startDate: '2026-10-24',
      endDate: '2026-10-24',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(saved).toHaveLength(1);
    expect(saved[0].allDay).toBe(true);
    expect(saved[0].startTime).toBe('');
    expect(saved[0].endTime).toBe('');
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should reject an all-day event when the end date is before the start date', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('[role="switch"]') as HTMLButtonElement).click();
    component.form.patchValue({
      title: 'Viagem',
      startDate: '2026-10-25',
      endDate: '2026-10-24',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(component.form.hasError('endTimeBeforeStart')).toBe(true);
    expect(element.querySelector('#event-end-time-order-error')).toBeTruthy();
  });

  it('should focus and scroll to the first invalid required field after an invalid submit', () => {
    const scroll = mockScrollIntoView();
    try {
      const fixture = createComponent(true);
      const component = fixture.componentInstance as any;
      const element = fixture.nativeElement as HTMLElement;

      component.form.patchValue({
        title: '',
        startDate: '2026-10-24',
        startTime: '09:00',
        endDate: '2026-10-24',
        endTime: '10:00',
      });
      component.onSubmit();
      fixture.detectChanges();

      const title = element.querySelector('#event-title') as HTMLInputElement;
      expect(document.activeElement).toBe(title);
      expect(scroll.calls).toEqual([title]);
    } finally {
      scroll.restore();
    }
  });

  it('should focus and scroll to the end time when the time order is invalid', () => {
    const scroll = mockScrollIntoView();
    try {
      const fixture = createComponent(true);
      const component = fixture.componentInstance as any;
      const element = fixture.nativeElement as HTMLElement;

      component.form.patchValue({
        title: 'Planejamento',
        startDate: '2026-10-24',
        startTime: '14:00',
        endDate: '2026-10-24',
        endTime: '13:00',
      });
      component.onSubmit();
      fixture.detectChanges();

      const endTime = element.querySelector('#event-end-time') as HTMLInputElement;
      expect(document.activeElement).toBe(endTime);
      expect(scroll.calls).toEqual([endTime]);
    } finally {
      scroll.restore();
    }
  });

  it('should focus and scroll to the end date when the end date is before the start date', () => {
    const scroll = mockScrollIntoView();
    try {
      const fixture = createComponent(true);
      const component = fixture.componentInstance as any;
      const element = fixture.nativeElement as HTMLElement;

      component.form.patchValue({
        title: 'Planejamento',
        startDate: '2026-10-25',
        startTime: '09:00',
        endDate: '2026-10-24',
        endTime: '10:00',
      });
      component.onSubmit();
      fixture.detectChanges();

      const endDate = element.querySelector('#event-end-date') as HTMLInputElement;
      expect(document.activeElement).toBe(endDate);
      expect(scroll.calls).toEqual([endDate]);
    } finally {
      scroll.restore();
    }
  });

  it('should trap keyboard focus inside the dialog with Tab and Shift+Tab', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;
    const dialog = element.querySelector('[role="dialog"]') as HTMLElement;
    const closeButton = element.querySelector(
      'button[aria-label="Fechar modal"]',
    ) as HTMLButtonElement;
    const submitButton = element.querySelector('button[type="submit"]') as HTMLButtonElement;

    closeButton.focus();

    const shiftTab = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    closeButton.dispatchEvent(shiftTab);

    expect(shiftTab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(submitButton);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const tab = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    submitButton.dispatchEvent(tab);

    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeButton);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('should close on Escape and restore focus to the trigger', async () => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Novo Evento';
    document.body.appendChild(trigger);
    trigger.focus();

    try {
      const fixture = createComponent(true);
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const title = element.querySelector('#event-title') as HTMLInputElement;

      expect(document.activeElement).toBe(title);

      title.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.open()).toBe(false);
      expect(element.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('should close on Escape from outside the dialog element', async () => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Novo Evento';
    document.body.appendChild(trigger);
    trigger.focus();

    try {
      const fixture = createComponent(true);
      await fixture.whenStable();

      trigger.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.open()).toBe(false);
      expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('should not restore focus to a trigger that was removed while open', async () => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Novo Evento';
    document.body.appendChild(trigger);
    trigger.focus();

    try {
      const fixture = createComponent(true);
      await fixture.whenStable();

      trigger.remove();
      (fixture.componentInstance as any).onCancel();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(document.body);
    } finally {
      trigger.remove();
    }
  });

  it('should emit cancel and close when the cancel button is clicked', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;
    let cancelled = false;

    fixture.componentInstance.cancel.subscribe(() => {
      cancelled = true;
    });

    const cancelButton = Array.from(element.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Cancelar'),
    );

    cancelButton?.click();
    fixture.detectChanges();

    expect(cancelled).toBe(true);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should close when clicking the backdrop or pressing Escape', () => {
    const fixture = createComponent(true);
    const element = fixture.nativeElement as HTMLElement;
    const backdrop = element.querySelector('[aria-hidden="true"]') as HTMLElement;

    backdrop.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const dialog = element.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should clear previous validation errors when reopened', () => {
    const fixture = createComponent(true);
    const component = fixture.componentInstance as any;

    component.form.patchValue({ title: '' });
    component.onSubmit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#event-title-error')).toBeTruthy();

    component.onCancel();
    fixture.detectChanges();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#event-title-error')).toBeNull();
  });

  it('should pre-fill the form when an event is provided', () => {
    const fixture = TestBed.createComponent(EventModalComponent);
    fixture.componentRef.setInput('event', {
      id: 'event-1',
      title: 'Reunião de equipe',
      startDate: '2026-11-05',
      startTime: '08:30',
      endDate: '2026-11-05',
      endTime: '09:30',
      allDay: false,
      description: 'Alinhamento semanal',
      category: 'meeting',
      status: 'scheduled',
      location: 'Sala 2',
      repeat: 'none',
      reminder: '5',
    });
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const title = element.querySelector('#event-title') as HTMLInputElement;
    const startDate = element.querySelector('#event-start-date') as HTMLInputElement;
    const endDate = element.querySelector('#event-end-date') as HTMLInputElement;
    const category = element.querySelector('#event-category') as HTMLSelectElement;
    const status = element.querySelector('#event-status') as HTMLSelectElement;
    const repeat = element.querySelector('#event-repeat') as HTMLSelectElement;
    const reminder = element.querySelector('#event-reminder') as HTMLSelectElement;

    expect(element.querySelector('#event-modal-title')?.textContent).toContain('Editar Evento');
    expect(element.textContent).toContain('Salvar Alterações');
    expect(title.value).toBe('Reunião de equipe');
    expect(startDate.value).toBe('2026-11-05');
    expect(endDate.value).toBe('2026-11-05');
    expect(category.value).toBe('meeting');
    expect(status.value).toBe('scheduled');
    expect(repeat.value).toBe('none');
    expect(reminder.value).toBe('5');
  });
});
