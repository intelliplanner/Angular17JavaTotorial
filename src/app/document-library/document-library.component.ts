import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LearningChatbotService, LearningDocument } from '../learning-chatbot/learning-chatbot.service';

@Component({
  selector: 'app-document-library',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './document-library.component.html',
  styleUrl: './document-library.component.css'
})
export class DocumentLibraryComponent implements OnInit {
  documents: LearningDocument[] = [];
  loading = true;
  errorMessage = '';

  constructor(private readonly learningService: LearningChatbotService) { }

  ngOnInit(): void {
    this.learningService.listDocuments().subscribe({
      next: documents => {
        this.documents = documents;
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = error instanceof HttpErrorResponse
          ? `Could not load the document list (${error.status || 'network error'}).`
          : 'Could not load the document list.';
        this.loading = false;
      }
    });
  }
}
