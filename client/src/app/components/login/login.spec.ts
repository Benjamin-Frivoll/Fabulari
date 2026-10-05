import { TestBed } from '@angular/core/testing';
import { Login } from './login';
import { componentProviders } from '../../testing/test-setup';

describe('Login', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [Login], providers: componentProviders });
    const fixture = TestBed.createComponent(Login);
    expect(fixture.componentInstance).toBeTruthy();
  });
});