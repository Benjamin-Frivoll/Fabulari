import { TestBed } from '@angular/core/testing';
import { SuperAdmin } from './super-admin';
import { componentProviders } from '../../testing/test-setup';

describe('SuperAdmin', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [SuperAdmin], providers: componentProviders });
    const fixture = TestBed.createComponent(SuperAdmin);
    expect(fixture.componentInstance).toBeTruthy();
  });
});