import { Component, effect, ElementRef, input, model, output, viewChild } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-confirm-dialog',
  styleUrl: './confirm-dialog.css',
  templateUrl: './confirm-dialog.html',
})
export class ConfirmDialogComponent {
  open = model.required<boolean>();
  title = input('Are you sure?');
  message = input('This action cannot be undone.');
  confirmLabel = input('Confirm');
  confirmed = output<void>();

  private dialogEl = viewChild.required<ElementRef<HTMLDialogElement>>('dialogEl');

  constructor() {
    effect(() => {
      const el = this.dialogEl().nativeElement;
      if (this.open()) {
        el.showModal();
      } else if (el.open) {
        el.close();
      }
    });
  }

  cancel() {
    this.open.set(false);
  }

  confirm() {
    this.confirmed.emit();
    this.open.set(false);
  }
}
