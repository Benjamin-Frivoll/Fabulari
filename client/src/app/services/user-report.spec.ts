import { TestBed } from '@angular/core/testing';
import { UserReport } from './user-report';
import { serviceProviders } from '../testing/test-setup';

describe('UserReport', () => {
  let service: UserReport;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(UserReport);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});