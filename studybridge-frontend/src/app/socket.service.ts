import { Injectable, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';

export interface SlotEvent {
  slotId: string;
  tutorId: string;
}

@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly socket: Socket = io('http://localhost:8080');

  readonly slotBooked = signal<SlotEvent | null>(null);
  readonly slotFreed = signal<SlotEvent | null>(null);

  constructor() {
    this.socket.on('slot:booked', (payload: SlotEvent) => {
      this.slotBooked.set(payload);
    });

    this.socket.on('slot:freed', (payload: SlotEvent) => {
      this.slotFreed.set(payload);
    });
  }
}
