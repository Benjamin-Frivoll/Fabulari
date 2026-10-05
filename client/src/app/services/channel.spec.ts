import { TestBed } from '@angular/core/testing';
import { Channel } from './channel';
import { serviceProviders } from '../testing/test-setup';

describe('Channel', () => {
  let service: Channel;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(Channel);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});