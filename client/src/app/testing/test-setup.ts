import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';

// services only need HttpClient
export const serviceProviders = [
  provideHttpClient(),
  provideHttpClientTesting()
];

// components also need a router and a stub ActivatedRoute
export const componentProviders = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
  { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } }
];