import { TestBed } from '@angular/core/testing';
import { GroupDeletionRequest } from './group-deletion-request';
import { serviceProviders } from '../testing/test-setup';

describe('GroupDeletionRequest', () => {
  let service: GroupDeletionRequest;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(GroupDeletionRequest);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});