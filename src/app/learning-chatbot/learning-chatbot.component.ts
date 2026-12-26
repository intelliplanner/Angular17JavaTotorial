import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ChatResponse,
  LEARNING_CATEGORIES,
  LearningCategory,
  LearningChatbotService
} from './learning-chatbot.service';

type ChatMessage = {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  response?: ChatResponse;
};

@Component({
  selector: 'app-learning-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './learning-chatbot.component.html'
})
export class LearningChatbotComponent {
  readonly categories = LEARNING_CATEGORIES;
  readonly starterQuestions = [
    'Explain the main concepts with a simple example.',
    'What should I learn first in this topic?',
    'Give me a practical interview question.'
  ];
  readonly apiDocsUrl = 'http://localhost:8000/docs';
  sessionId = crypto.randomUUID();
  messages: ChatMessage[] = [{
    id: 0,
    role: 'assistant',
    text: 'Hi! I’m your learning assistant. Ask a question about Java, Spring Boot, Microservices, Design Patterns, or Database.'
  }];
  question = '';
  selectedCategory: LearningCategory | null = null;
  isSending = false;
  private nextMessageId = 1;

  @ViewChild('messagesPane') private messagesPane?: ElementRef<HTMLElement>;

  constructor(private readonly chatbotService: LearningChatbotService) { }

  sendQuestion(question = this.question): void {
    const text = question.trim();
    if (!text || this.isSending || text.length > 4000) return;

    this.messages.push({ id: this.nextMessageId++, role: 'user', text });
    this.question = '';
    this.isSending = true;
    this.scrollToLatest();

    this.chatbotService.sendMessage({
      question: text,
      category: this.selectedCategory,
      sessionId: this.sessionId
    }).subscribe({
      next: response => {
        this.messages.push({
          id: this.nextMessageId++,
          role: 'assistant',
          text: response.answer,
          response
        });
        this.isSending = false;
        this.scrollToLatest();
      },
      error: error => {
        this.messages.push({
          id: this.nextMessageId++,
          role: 'assistant',
          text: this.getErrorMessage(error)
        });
        this.isSending = false;
        this.scrollToLatest();
      }
    });
  }

  onEnter(event: Event): void {
    if (event instanceof KeyboardEvent && event.shiftKey) return;
    event.preventDefault();
    this.sendQuestion();
  }

  askSuggestedQuestion(question: string): void {
    this.sendQuestion(question);
  }

  formatConfidence(confidence: number): string {
    return `${Math.round(confidence * 100)}%`;
  }

  startNewChat(): void {
    this.sessionId = crypto.randomUUID();
    this.messages = [{
      id: this.nextMessageId++,
      role: 'assistant',
      text: 'New chat started. What would you like to learn?'
    }];
    this.question = '';
  }

  private scrollToLatest(): void {
    setTimeout(() => {
      const pane = this.messagesPane?.nativeElement;
      if (pane) pane.scrollTop = pane.scrollHeight;
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail;
      const reason = typeof detail === 'string' ? detail : error.message;
      return `I couldn’t get a response from the learning API (${error.status || 'network error'}). ${reason}`;
    }
    return 'I couldn’t get a response from the learning API. Please try again.';
  }
}
