import { TestBed } from '@angular/core/testing';
import { Group } from './group';
import { serviceProviders } from '../testing/test-setup';

describe('Group', () => {
  let service: Group;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(Group);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});