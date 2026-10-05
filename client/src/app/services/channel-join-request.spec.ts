import { TestBed } from '@angular/core/testing';
import { ChannelJoinRequest } from './channel-join-request';
import { serviceProviders } from '../testing/test-setup';

describe('ChannelJoinRequest', () => {
  let service: ChannelJoinRequest;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(ChannelJoinRequest);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});