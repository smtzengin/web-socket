import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatMessage, WebsocketService } from './websocket.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'web-socket';
  // Messages shown in the UI (history + live messages)
  public messages: ChatMessage[] = [];

  // Bound to the input field
  public newMessage: string = '';

  // A simple random username for demo purposes
  public username: string = '';

  // When the server finishes sending history it will emit a meta
  // message with the number of loaded messages; we show this in the UI
  // briefly via `historyLoadedCount`.
  public historyLoadedCount?: number;

  // Subscriptions to messages and history notifications (cleaned up on destroy)
  private messageSubscription?: Subscription;
  private historySubscription?: Subscription;

  constructor(private wsService: WebsocketService)
  {
    this.username = 'User' + Math.floor(Math.random() * 1000);
    this.messageSubscription = new Subscription();
  }

  ngOnInit(): void {
    // Subscribe to incoming messages (history items will come first)
    this.messageSubscription = this.wsService.getMessages().subscribe((msg: ChatMessage) => {
      // Messages are appended in arrival order. The server sends
      // history messages immediately after connect, so they will be
      // received before live messages (unless a race happens).
      this.messages.push(msg);
    });

    // Subscribe to the historyLoaded$ meta notification so we can
    // inform the user how many prior messages were loaded on join.
    this.historySubscription = this.wsService.historyLoaded$.subscribe((count: number) => {
      this.historyLoadedCount = count;
      // clear notification after 4 seconds
      setTimeout(() => this.historyLoadedCount = undefined, 4000);
    });
  }

  public sendMessage(): void {
    if(this.newMessage.trim().length > 0) {
      const chatMsg: ChatMessage = {
        user: this.username,
        message: this.newMessage,
        timestamp: new Date()
      };

      this.wsService.sendMessage(chatMsg);

      this.messages.push(chatMsg);
      this.newMessage = '';
    }
  }

  ngOnDestroy(): void {
    if(this.messageSubscription) {
      this.messageSubscription.unsubscribe();
    }
    if (this.historySubscription) {
      this.historySubscription.unsubscribe();
    }
    this.wsService.closeConnection();
  }

}
