import { TestBed } from '@angular/core/testing';
import { QuizQuestion } from '../models/question';
import { QuizService } from './quiz.service';

describe('QuizService', () => {
  let service: QuizService;
  const questions: QuizQuestion[] = [
    {
      id: 1,
      category: 'Java',
      subCategory: 'Core Java',
      difficulty: 'Easy',
      question: 'Which keyword creates a class?',
      image: '',
      options: ['class', 'new', 'object'],
      correctAnswer: 'class',
      explanation: 'The class keyword declares a class.'
    },
    {
      id: 2,
      category: 'Java',
      subCategory: 'Core Java',
      difficulty: 'Easy',
      question: 'Which type stores true or false?',
      image: '',
      options: ['boolean', 'int', 'char'],
      correctAnswer: 'boolean',
      explanation: 'boolean stores true or false.'
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(QuizService);
  });

  it('starts and persists a quiz session', () => {
    service.start(questions, 'Java', 'Core Java', 'Easy');

    expect(service.activeSession?.questions.length).toBe(2);
    expect(service.activeSession?.remainingSeconds).toBe(1800);
    expect(service.activeSession?.answers.length).toBe(2);
  });

  it('scores answers and persists the completed review', () => {
    service.start(questions, 'Java', 'Core Java', 'Easy');
    const session = service.activeSession!;
    for (let index = 0; index < session.questions.length; index++) {
      service.updateAnswer(index, { selectedAnswer: session.questions[index].correctAnswer });
    }

    const result = service.finish();
    expect(result?.correct).toBe(2);
    expect(result?.attempted).toBe(2);
    expect(result?.percentage).toBe(100);
    expect(result?.questions.length).toBe(2);
    expect(service.activeSession).toBeNull();
    expect(service.results[0].id).toBe(result!.id);
  });
});
