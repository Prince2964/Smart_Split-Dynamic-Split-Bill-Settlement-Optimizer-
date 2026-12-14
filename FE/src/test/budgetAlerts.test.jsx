import { it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BudgetAlerts from '../components/BudgetAlerts';

it('warns once per threshold, clears after corrections and ignores unset limits', () => {
  const view = amount => <BudgetAlerts group={{budget:{total:100,categories:{Food:0}},expenses:[{category:'Food',amount}]}}/>;
  const {rerender} = render(view(79.99));
  expect(screen.queryByRole('region')).toBeNull();
  rerender(view(80));
  expect(screen.getByText(/80% used/)).toBeVisible();
  fireEvent.click(screen.getByText('Dismiss'));
  rerender(view(100));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText(/100% used/)).toBeVisible();
  rerender(view(100.01));
  expect(screen.getByRole('alert')).toBeVisible();
  expect(screen.getByText(/exceeded by ₹0.01/)).toBeVisible();
  rerender(view(30));
  expect(screen.queryByRole('region')).toBeNull();
});

it('checks categories independently without an overall limit', () => {
  render(<BudgetAlerts group={{budget:{categories:{Food:100,Travel:200}},
    expenses:[{category:'Food',amount:81},{category:'Travel',amount:220}]}}/>);
  expect(screen.getByText(/Food budget warning/)).toBeVisible();
  expect(screen.getByText(/Travel budget exceeded by ₹20/)).toBeVisible();
});
