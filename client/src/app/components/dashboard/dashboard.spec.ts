import { TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';
import { componentProviders } from '../../testing/test-setup';

describe('Dashboard', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [Dashboard], providers: componentProviders });
    const fixture = TestBed.createComponent(Dashboard);
    expect(fixture.componentInstance).toBeTruthy();
  });
});