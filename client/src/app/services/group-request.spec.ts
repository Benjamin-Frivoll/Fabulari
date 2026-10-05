import { TestBed } from '@angular/core/testing';
import { GroupRequest } from './group-request';
import { serviceProviders } from '../testing/test-setup';

describe('GroupRequest', () => {
  let service: GroupRequest;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(GroupRequest);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});