import { TestBed } from '@angular/core/testing';
import { Message } from './message';
import { serviceProviders } from '../testing/test-setup';

describe('Message', () => {
  let service: Message;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(Message);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});