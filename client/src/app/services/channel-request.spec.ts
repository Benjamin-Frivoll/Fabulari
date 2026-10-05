import { TestBed } from '@angular/core/testing';
import { ChannelRequest } from './channel-request';
import { serviceProviders } from '../testing/test-setup';

describe('ChannelRequest', () => {
  let service: ChannelRequest;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(ChannelRequest);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});