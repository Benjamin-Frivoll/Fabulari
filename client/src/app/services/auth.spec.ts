import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Auth } from './auth';
import { serviceProviders } from '../testing/test-setup';

describe('Auth', () => {
  let service: Auth;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: serviceProviders });
    service = TestBed.inject(Auth);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('login() sends a POST to the login endpoint', () => {
    const httpMock = TestBed.inject(HttpTestingController);

    service.login('a@b.com', 'pw').subscribe();

    const req = httpMock.expectOne(r => r.url.endsWith('/login'));
    expect(req.request.method).toBe('POST');
    req.flush({ id: '1', email: 'a@b.com' });
    httpMock.verify();
  });
});