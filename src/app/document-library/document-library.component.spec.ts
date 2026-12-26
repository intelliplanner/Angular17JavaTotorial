import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LearningChatbotService } from '../learning-chatbot/learning-chatbot.service';
import { DocumentLibraryComponent } from './document-library.component';

describe('DocumentLibraryComponent', () => {
  let fixture: ComponentFixture<DocumentLibraryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentLibraryComponent],
      providers: [
        provideRouter([]),
        {
          provide: LearningChatbotService,
          useValue: {
            listDocuments: () => of([
              { filename: 'Collections.pdf', url: 'http://localhost:8000/documents/Collections.pdf' }
            ])
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentLibraryComponent);
    fixture.detectChanges();
  });

  it('shows every available document with a direct PDF link', () => {
    const element = fixture.nativeElement as HTMLElement;
    const link = element.querySelector('.open-document') as HTMLAnchorElement;

    expect(element.textContent).toContain('1 documents');
    expect(element.textContent).toContain('Collections.pdf');
    expect(link.href).toBe('http://localhost:8000/documents/Collections.pdf');
    expect(link.target).toBe('_blank');
  });
});
