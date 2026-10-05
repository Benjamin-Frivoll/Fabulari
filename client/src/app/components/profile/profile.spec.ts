import { TestBed } from '@angular/core/testing';
import { Profile } from './profile';
import { componentProviders } from '../../testing/test-setup';

describe('Profile', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [Profile], providers: componentProviders });
    const fixture = TestBed.createComponent(Profile);
    expect(fixture.componentInstance).toBeTruthy();
  });
});