import { TestBed } from '@angular/core/testing';
import { Register } from './register';
import { componentProviders } from '../../testing/test-setup';

describe('Register', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [Register], providers: componentProviders });
    const fixture = TestBed.createComponent(Register);
    expect(fixture.componentInstance).toBeTruthy();
  });
});