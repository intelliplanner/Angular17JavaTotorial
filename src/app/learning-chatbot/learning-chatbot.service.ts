import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export const LEARNING_CATEGORIES = [
  'Java',
  'Hibernate/JPA',
  'Spring Boot',
  'Microservices',
  'Design Patterns',
  'Kafka',
  'Docker',
  'GCP',
  // 'Kubernetes',
  // 'Cloud Computing',
  // 'DevOps',
  // 'Testing',
  'Database'
] as const;

export type LearningCategory = typeof LEARNING_CATEGORIES[number];

export interface ChatRequest {
  question: string;
  category: LearningCategory | null;
  sessionId: string;
}

export interface SourceCitation {
  document: string;
  page: number;
}

export interface LearningDocument {
  filename: string;
  url: string;
}

export interface ChatResponse {
  answer: string;
  confidence: number;
  sources: SourceCitation[];
  relatedTopics: string[];
  suggestedQuestions: string[];
  sessionId: string | null;
  category: string | null;
  notFound: boolean;
}

@Injectable({ providedIn: 'root' })
export class LearningChatbotService {
  private readonly apiUrl = environment.learningApiUrl.replace(/\/$/, '');

  constructor(private readonly http: HttpClient) { }

  sendMessage(request: ChatRequest): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.apiUrl}/chat`, request);
  }

  listDocuments(): Observable<LearningDocument[]> {
    return this.http.get<LearningDocument[]>(`${this.apiUrl}/documents`);
  }
}
