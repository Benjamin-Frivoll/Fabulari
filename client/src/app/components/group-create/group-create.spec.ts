import { TestBed } from '@angular/core/testing';
import { GroupCreate } from './group-create';
import { componentProviders } from '../../testing/test-setup';

describe('GroupCreate', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [GroupCreate], providers: componentProviders });
    const fixture = TestBed.createComponent(GroupCreate);
    expect(fixture.componentInstance).toBeTruthy();
  });
});