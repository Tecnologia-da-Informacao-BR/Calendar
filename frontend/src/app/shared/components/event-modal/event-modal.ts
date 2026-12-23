import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { AppIconComponent } from '../icon/icon';

/**
 * Static options used by the event modal.
 * API integration is intentionally out of scope for issue #206.
 */
export const EVENT_CATEGORIES = [
  { value: 'personal', label: 'Pessoal (Azul)' },
  { value: 'work', label: 'Trabalho' },
  { value: 'meeting', label: 'Reunião' },
  { value: 'study', label: 'Estudo' },
] as const;

export const EVENT_STATUSES = [
  { value: 'scheduled', label: 'Agendado' },
  { value: 'completed', label: 'Concluído' },
  { value: 'cancelled', label: 'Cancelado' },
] as const;

export const EVENT_REPEAT_OPTIONS = [
  { value: 'none', label: 'Não se repete' },
  { value: 'daily', label: 'Todos os dias' },
  { value: 'weekly', label: 'Toda semana' },
  { value: 'monthly', label: 'Todo mês' },
] as const;

export const EVENT_REMINDER_OPTIONS = [
  { value: '5', label: '5 minutos antes' },
  { value: '10', label: '10 minutos antes' },
  { value: '30', label: '30 minutos antes' },
  { value: '60', label: '1 hora antes' },
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number]['value'];
export type EventStatus = (typeof EVENT_STATUSES)[number]['value'];
export type EventRepeat = (typeof EVENT_REPEAT_OPTIONS)[number]['value'];
export type EventReminder = (typeof EVENT_REMINDER_OPTIONS)[number]['value'];

export interface EventFormValue {
  title: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  description: string;
  category: EventCategory;
  status: EventStatus;
  location: string;
  repeat: EventRepeat;
  reminder: EventReminder;
}

/** Data used to pre-fill the modal when editing an existing event. */
export interface EventModalData extends EventFormValue {
  id?: string;
}

export type EventModalField =
  | 'title'
  | 'startDate'
  | 'startTime'
  | 'endDate'
  | 'endTime'
  | 'allDay'
  | 'description'
  | 'category'
  | 'status'
  | 'location'
  | 'repeat'
  | 'reminder';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  '[tabindex]',
].join(',');

/**
 * Ensures the end date/time is strictly later than the start date/time,
 * or that end date is on or after start date for all-day events.
 */
function endTimeAfterStartTimeValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const allDay = Boolean(group.get('allDay')?.value);
    const startDate = group.get('startDate')?.value;
    const startTime = group.get('startTime')?.value;
    const endDate = group.get('endDate')?.value;
    const endTime = group.get('endTime')?.value;

    if (!startDate || !endDate) {
      return null;
    }

    if (allDay) {
      return endDate >= startDate ? null : { endTimeBeforeStart: true };
    }

    if (!startTime || !endTime) {
      return null;
    }

    const start = new Date(`${startDate}T${startTime}`);
    const end = new Date(`${endDate}T${endTime}`);

    return end.getTime() > start.getTime() ? null : { endTimeBeforeStart: true };
  };
}

/**
 * Static modal for creating and editing events.
 *
 * Usage:
 *   <app-event-modal [(open)]="isModalOpen" [event]="eventToEdit" (save)="onSave($event)" />
 *
 * The component only handles UI state and validation. Persisting the event is
 * the responsibility of the parent component.
 */
@Component({
  selector: 'app-event-modal',
  standalone: true,
  imports: [ReactiveFormsModule, AppIconComponent],
  templateUrl: './event-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventModalComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  private readonly focusableFields: ReadonlyArray<{ field: EventModalField; id: string }> = [
    { field: 'title', id: 'event-title' },
    { field: 'startDate', id: 'event-start-date' },
    { field: 'startTime', id: 'event-start-time' },
    { field: 'endDate', id: 'event-end-date' },
    { field: 'endTime', id: 'event-end-time' },
    { field: 'description', id: 'event-description' },
    { field: 'category', id: 'event-category' },
    { field: 'status', id: 'event-status' },
    { field: 'location', id: 'event-location' },
    { field: 'repeat', id: 'event-repeat' },
    { field: 'reminder', id: 'event-reminder' },
  ];

  private previouslyFocusedElement: HTMLElement | null = null;
  private wasOpen = false;

  /** Two-way binding that controls whether the modal is visible. */
  readonly open = model(false);

  /** When provided, the modal opens in edit mode pre-filled with this data. */
  readonly event = input<EventModalData | null>(null);

  /** Emits the normalized form value when a valid event is saved. */
  readonly save = output<EventFormValue>();

  /** Emits when the user dismisses the modal without saving. */
  readonly cancel = output<void>();

  /** Tracks whether the form has been submitted at least once. */
  protected readonly submitted = signal(false);

  protected readonly categories = EVENT_CATEGORIES;
  protected readonly statuses = EVENT_STATUSES;
  protected readonly repeatOptions = EVENT_REPEAT_OPTIONS;
  protected readonly reminderOptions = EVENT_REMINDER_OPTIONS;
  protected readonly isEditing = computed(() => this.event() !== null);

  protected readonly form = this.formBuilder.group(
    {
      title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)]],
      startDate: ['', [Validators.required]],
      startTime: ['', [Validators.required]],
      endDate: ['', [Validators.required]],
      endTime: ['', [Validators.required]],
      allDay: [false],
      description: ['', [Validators.maxLength(500)]],
      category: ['personal' as EventCategory],
      status: ['scheduled' as EventStatus],
      location: ['', [Validators.maxLength(120)]],
      repeat: ['none' as EventRepeat],
      reminder: ['5' as EventReminder],
    },
    { validators: endTimeAfterStartTimeValidator() },
  );

  constructor() {
    // Remember the element that opened the modal and restore focus when it closes.
    effect(() => {
      const isOpen = this.open();
      if (typeof document === 'undefined') {
        return;
      }

      if (isOpen && !this.wasOpen) {
        const activeElement = document.activeElement;
        this.previouslyFocusedElement =
          activeElement instanceof HTMLElement && activeElement !== document.body
            ? activeElement
            : null;
      } else if (!isOpen && this.wasOpen) {
        this.restoreFocus();
      }

      this.wasOpen = isOpen;
    });

    // Reset the form and move focus into the dialog whenever it opens.
    effect(() => {
      if (this.open()) {
        this.fillForm(this.event());
        this.submitted.set(false);

        if (typeof document !== 'undefined') {
          queueMicrotask(() => {
            if (this.open()) {
              this.titleInput()?.nativeElement.focus();
            }
          });
        }
      }
    });

    // Escape closes the modal even if focus is outside the dialog.
    effect((onCleanup) => {
      if (typeof document === 'undefined' || !this.open()) {
        return;
      }

      const handleKeydown = (event: KeyboardEvent) => this.onDocumentKeydown(event);
      document.addEventListener('keydown', handleKeydown);

      onCleanup(() => document.removeEventListener('keydown', handleKeydown));
    });

    // Prevent the page behind the modal from scrolling while it is open.
    effect((onCleanup) => {
      if (typeof document === 'undefined' || !this.open()) {
        return;
      }

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      onCleanup(() => {
        document.body.style.overflow = previousOverflow;
      });
    });
  }

  /** Returns true when a field error should be displayed. */
  protected showError(field: EventModalField, errorCode: string): boolean {
    const control = this.form.controls[field];
    return (control.touched || this.submitted()) && control.hasError(errorCode);
  }

  /** Returns true when any of the provided errors should be displayed for a field. */
  protected hasFieldError(field: EventModalField, ...errorCodes: string[]): boolean {
    return errorCodes.some((errorCode) => this.showError(field, errorCode));
  }

  protected hasTitleError(): boolean {
    return this.hasFieldError('title', 'required', 'pattern');
  }

  protected hasStartDateError(): boolean {
    return this.hasFieldError('startDate', 'required');
  }

  protected hasStartTimeError(): boolean {
    return this.hasFieldError('startTime', 'required');
  }

  protected hasEndDateError(): boolean {
    return this.hasFieldError('endDate', 'required') || this.showEndTimeOrderError();
  }

  protected hasEndTimeError(): boolean {
    return this.hasFieldError('endTime', 'required') || this.showEndTimeOrderError();
  }

  protected startDateDescribedBy(): string | null {
    return this.hasStartDateError() ? 'event-start-date-error' : null;
  }

  protected startTimeDescribedBy(): string | null {
    return this.hasStartTimeError() ? 'event-start-time-error' : null;
  }

  protected endDateDescribedBy(): string | null {
    const ids: string[] = [];
    if (this.hasFieldError('endDate', 'required')) {
      ids.push('event-end-date-error');
    }
    if (this.showEndTimeOrderError()) {
      ids.push('event-end-time-order-error');
    }
    return ids.length > 0 ? ids.join(' ') : null;
  }

  protected endTimeDescribedBy(): string | null {
    const ids: string[] = [];
    if (this.hasFieldError('endTime', 'required')) {
      ids.push('event-end-time-error');
    } else if (this.showEndTimeOrderError()) {
      ids.push('event-end-time-order-error');
    }
    return ids.length > 0 ? ids.join(' ') : null;
  }

  /** Returns true when the end date/time is not later than the start date/time. */
  protected showEndTimeOrderError(): boolean {
    const { startDate, startTime, endDate, endTime, allDay } = this.form.controls;
    const shouldEvaluate =
      startDate.touched ||
      startTime.touched ||
      endDate.touched ||
      endTime.touched ||
      this.submitted();

    if (!shouldEvaluate || !startDate.value || !endDate.value) {
      return false;
    }

    if (!allDay.value && (!startTime.value || !endTime.value)) {
      return false;
    }

    return this.form.hasError('endTimeBeforeStart');
  }

  protected onDialogKeydown(event: KeyboardEvent): void {
    if (this.handleModalKeydown(event)) {
      event.stopPropagation();
    }
  }

  private onDocumentKeydown(event: KeyboardEvent): void {
    this.handleModalKeydown(event);
  }

  private handleModalKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.onCancel();
      return true;
    }

    if (event.key === 'Tab') {
      this.trapFocus(event);
      return true;
    }

    return false;
  }

  protected toggleAllDay(): void {
    const control = this.form.controls.allDay;
    const nextValue = !control.value;
    control.setValue(nextValue);
    control.markAsDirty();
    this.syncTimeControlsForAllDay(nextValue);
    this.form.updateValueAndValidity();
  }

  protected onSubmit(): void {
    this.submitted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusFirstInvalidField();
      return;
    }

    const raw = this.form.getRawValue();

    this.save.emit({
      title: raw.title.trim(),
      startDate: raw.startDate,
      startTime: raw.allDay ? '' : raw.startTime,
      endDate: raw.endDate,
      endTime: raw.allDay ? '' : raw.endTime,
      allDay: raw.allDay,
      description: raw.description.trim(),
      category: raw.category,
      status: raw.status,
      location: raw.location.trim(),
      repeat: raw.repeat,
      reminder: raw.reminder,
    });

    this.close();
  }

  protected onCancel(): void {
    this.cancel.emit();
    this.close();
  }

  private close(): void {
    this.open.set(false);
    this.submitted.set(false);
  }

  private focusFirstInvalidField(): void {
    if (typeof document === 'undefined') {
      return;
    }

    const elementId = this.firstInvalidFieldId();
    const element = elementId
      ? this.dialog()?.nativeElement.querySelector<HTMLElement>(`#${elementId}`)
      : null;
    if (!element) {
      return;
    }

    element.focus({ preventScroll: true });
    element.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }

  private firstInvalidFieldId(): string | null {
    for (const { field, id } of this.focusableFields) {
      if (this.form.controls[field].invalid) {
        return id;
      }

      if (field === 'endTime' && this.form.hasError('endTimeBeforeStart')) {
        const { startDate, endDate, allDay } = this.form.controls;
        if (
          !allDay.value &&
          startDate.value &&
          endDate.value &&
          endDate.value === startDate.value
        ) {
          return 'event-end-time';
        }
        return 'event-end-date';
      }
    }

    return null;
  }

  private trapFocus(event: KeyboardEvent): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) {
      return;
    }

    const focusableElements = this.getFocusableElements(dialog);
    if (focusableElements.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    const activeElement = document.activeElement;

    if (activeElement === dialog) {
      event.preventDefault();
      (event.shiftKey ? lastElement : firstElement).focus();
      return;
    }

    if (!(activeElement instanceof Node) || !dialog.contains(activeElement)) {
      event.preventDefault();
      (event.shiftKey ? lastElement : firstElement).focus();
      return;
    }

    if (event.shiftKey && activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  private getFocusableElements(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (element) => {
        if (
          element.hasAttribute('disabled') ||
          element.hasAttribute('hidden') ||
          element.getAttribute('aria-hidden') === 'true' ||
          element.tabIndex < 0
        ) {
          return false;
        }

        const style = window.getComputedStyle(element);
        return style.display !== 'none' && style.visibility !== 'hidden';
      },
    );
  }

  private restoreFocus(): void {
    if (typeof document === 'undefined') {
      return;
    }

    const element = this.previouslyFocusedElement;
    this.previouslyFocusedElement = null;

    if (element && this.isRestorableElement(element)) {
      element.focus();
      return;
    }

    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement && activeElement !== document.body) {
      activeElement.blur();
    }
  }

  private isRestorableElement(element: HTMLElement): boolean {
    if (!element.isConnected || element.hasAttribute('disabled')) {
      return false;
    }

    if (element.closest('[hidden], [aria-hidden="true"], [inert]')) {
      return false;
    }

    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }

    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const isInViewport =
        rect.bottom > 0 && rect.right > 0 && rect.top < viewportHeight && rect.left < viewportWidth;
      if (!isInViewport) {
        return false;
      }
    }

    return true;
  }

  private fillForm(event: EventModalData | null): void {
    const today = this.today();
    const allDay = event?.allDay ?? false;

    this.form.reset({
      title: event?.title ?? '',
      startDate: event?.startDate ?? today,
      startTime: event?.startTime ?? '',
      endDate: event?.endDate ?? today,
      endTime: event?.endTime ?? '',
      allDay,
      description: event?.description ?? '',
      category: event?.category ?? 'personal',
      status: event?.status ?? 'scheduled',
      location: event?.location ?? '',
      repeat: event?.repeat ?? 'none',
      reminder: event?.reminder ?? '5',
    });

    this.syncTimeControlsForAllDay(allDay);
    this.form.updateValueAndValidity();
  }

  private syncTimeControlsForAllDay(allDay: boolean): void {
    const { startTime, endTime } = this.form.controls;

    if (allDay) {
      startTime.disable({ emitEvent: false });
      endTime.disable({ emitEvent: false });
    } else {
      startTime.enable({ emitEvent: false });
      endTime.enable({ emitEvent: false });
    }
  }

  /** Returns today's date in the local timezone as YYYY-MM-DD. */
  private today(): string {
    const now = new Date();
    const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);

    return localTime.toISOString().slice(0, 10);
  }
}
