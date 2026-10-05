import { TestBed } from '@angular/core/testing';
import { AuditLog } from './audit.log';
import { serviceProviders } from '../testing/test-setup';

describe('AuditLog', () => {
  let service: AuditLog;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(AuditLog);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});