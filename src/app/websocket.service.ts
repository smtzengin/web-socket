import { Injectable } from '@angular/core';
import { Observable, Subject, timer } from 'rxjs';
import { retry, tap } from 'rxjs/operators';
import { WebSocketSubject, WebSocketSubjectConfig } from 'rxjs/webSocket';

/*
  WebsocketService (client)

  Responsibilities:
  - Open and manage a WebSocketSubject connection to the server.
  - Safely parse incoming messages (handle Blob/string/object payloads).
  - Expose `messages$` for chat messages and `historyLoaded$` for a
    single meta notification (number of history messages sent by the
    server on connect).
  - Provide a bounded retry policy with exponential backoff.

  Rationale:
  - Browsers may deliver MessageEvent.data as a Blob in some cases; a
    synchronous JSON.parse on the raw MessageEvent would throw. To
    support that we return raw `e.data` from the WebSocketSubject
    deserializer and perform parsing (including Blob.text()) inside
    the subscription where asynchronous operations are allowed.
*/

export interface ChatMessage{
  user: string;
  message: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class WebsocketService {
  private socket$: WebSocketSubject<ChatMessage> | null = null;

  private messagesSubject = new Subject<ChatMessage>();
  public messages$ = this.messagesSubject.asObservable();
  private historyLoadedSubject = new Subject<number>();
  public historyLoaded$ = this.historyLoadedSubject.asObservable();

  private readonly url = 'ws://127.0.0.1:8080/chat';

  constructor() {
    this.connect();
  }

  private connect(): void {
    if (this.socket$) {
      return;
    }

    const config: WebSocketSubjectConfig<ChatMessage> = {
      url: this.url,
      openObserver: {
        next: () => console.log('[WebsocketService] connected to', this.url)
      },
      closeObserver: {
        next: (ev: CloseEvent) => console.log('[WebsocketService] connection closed', ev)
      },

      serializer: (msg: ChatMessage) => JSON.stringify(msg),

      deserializer: (e: MessageEvent) => e.data,
    };

    this.socket$ = new WebSocketSubject<ChatMessage>(config);

    const maxRetries = 5;
    this.socket$.pipe(
      retry({
        count: maxRetries,
        delay: (err, retryCount) => {
          const attempt = retryCount + 1;
          const backoff = Math.min(2000 * Math.pow(2, attempt - 1), 30000);
          console.error('[WebsocketService] socket error, will retry', { err, attempt, backoff });
          return timer(backoff);
        }
      })
    ).subscribe({
      next: (incoming: any) => {
        if (incoming instanceof Blob) {
            incoming.text().then(text => {
              try {
                const parsed = JSON.parse(text);
                if (parsed && parsed.__meta === 'history') {
                  this.historyLoadedSubject.next(parsed.count ?? 0);
                } else {
                  const msg = parsed as ChatMessage;
                  this.messagesSubject.next(msg);
                }
            } catch (err) {
              console.error('[WebsocketService] failed to parse blob message', text, err);
            }
          }).catch(err => console.error('[WebsocketService] failed to read blob', err));
        } else if (typeof incoming === 'string') {
          try {
              const parsed = JSON.parse(incoming);
              if (parsed && parsed.__meta === 'history') {
                this.historyLoadedSubject.next(parsed.count ?? 0);
              } else {
                const msg = parsed as ChatMessage;
                this.messagesSubject.next(msg);
              }
          } catch (err) {
            console.error('[WebsocketService] failed to parse string message', incoming, err);
          }
        } else if (incoming && typeof incoming === 'object') {
            // already an object (could be parsed by WebSocketSubject), check meta then forward
            const obj: any = incoming;
            if (obj && obj.__meta === 'history') {
              this.historyLoadedSubject.next(obj.count ?? 0);
            } else {
              this.messagesSubject.next(incoming as ChatMessage);
            }
        } else {
          console.warn('[WebsocketService] received unknown message type', incoming);
        }
      },
      error: (err) => console.error('[WebsocketService] subscription error', err),
      complete: () => {
        console.log('[WebsocketService] socket completed');
        this.socket$ = null;
      }
    });
  }

  public getMessages(): Observable<ChatMessage> {
    return this.messages$;
  }

  public sendMessage(msg: ChatMessage): void {
    if (!this.socket$) {
      console.warn('[WebsocketService] socket not connected, attempting to reconnect');
      this.connect();
    }
    try {
      this.socket$?.next(msg);
    } catch (err) {
      console.error('[WebsocketService] failed to send message', err);
    }
  }

  public closeConnection(): void {
    this.socket$?.complete();
    this.socket$ = null;
  }
}
