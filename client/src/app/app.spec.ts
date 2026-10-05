import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { componentProviders } from './testing/test-setup';

describe('App', () => {
  it('should create the app', () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: componentProviders
    });
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});