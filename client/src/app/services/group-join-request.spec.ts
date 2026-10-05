import { TestBed } from '@angular/core/testing';
import { GroupJoinRequest } from './group-join-request';
import { serviceProviders } from '../testing/test-setup';

describe('GroupJoinRequest', () => {
  let service: GroupJoinRequest;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(GroupJoinRequest);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});