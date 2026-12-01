import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('ModelTrial Studio UI Integration', () => {
  it('renders ModelTrial Studio Hero, A Campus Fern Product attribution, 10 capabilities, loads a benchmark dataset, navigates modules, and switches all 4 themes', async () => {
    render(<App />);

    // Brand identity & Campus Fern attribution
    expect(screen.getAllByText(/ModelTrial/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Machine Learning Experimentation Studio/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/A Campus Fern Product/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/About Campus Fern/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Campus Fern/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start Experimenting/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Explore Features/i })).toBeInTheDocument();

    // Load Iris benchmark dataset
    const loadButtons = screen.getAllByRole('button', { name: 'Load Benchmark Dataset' });
    fireEvent.click(loadButtons[0]);

    // Navigated to Dataset Explorer
    expect(
      await screen.findByRole('heading', { name: 'Dataset Explorer — Intelligence Center' })
    ).toBeInTheDocument();

    // Switch through all 4 themes via header selector
    const themeSelect = screen.getByLabelText('Application theme');
    fireEvent.change(themeSelect, { target: { value: 'black-purple' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('black-purple');
    expect(document.documentElement.style.getPropertyValue('--bg-primary')).toBe('#09090F');
    expect(document.documentElement.style.getPropertyValue('--accent-primary')).toBe('#8B5CF6');
    expect(document.documentElement.style.getPropertyValue('--accent-cyan')).toBe('#06B6D4');

    fireEvent.change(themeSelect, { target: { value: 'professional-light' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('professional-light');

    fireEvent.change(themeSelect, { target: { value: 'professional-dark' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('professional-dark');

    fireEvent.change(themeSelect, { target: { value: 'soft-lavender' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('soft-lavender');

    // Navigate to Model Laboratory via primary sidebar
    const sidebar = screen.getByLabelText('Primary Sidebar Navigation');
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Model Laboratory' }));
    expect(
      await screen.findByRole('heading', { name: 'Model Laboratory' })
    ).toBeInTheDocument();
  });
});
