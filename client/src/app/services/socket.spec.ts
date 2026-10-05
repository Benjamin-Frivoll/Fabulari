import { TestBed } from '@angular/core/testing';
import { SocketService } from './socket';
import { serviceProviders } from '../testing/test-setup';

describe('SocketService', () => {
  let service: SocketService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(SocketService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});