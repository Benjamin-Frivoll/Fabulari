import { TestBed } from '@angular/core/testing';
import { GroupAdmin } from './group-admin';
import { componentProviders } from '../../testing/test-setup';

describe('GroupAdmin', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [GroupAdmin], providers: componentProviders });
    const fixture = TestBed.createComponent(GroupAdmin);
    expect(fixture.componentInstance).toBeTruthy();
  });
});