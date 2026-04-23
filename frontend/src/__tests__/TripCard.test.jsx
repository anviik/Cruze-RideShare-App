import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripCard from '../components/TripCard';

const mockTrip = {
  id: 'trip-1',
  from_address: '123 Main St, Springfield',
  to_address: 'Stanford University, Palo Alto, CA',
  depart_time: '2024-06-15T08:00:00Z',
  seats_available: 3,
  seats_total: 4,
  status: 'open',
  distance_miles: 28.5,
  duration_minutes: 40,
  driver: { id: 'driver-1', full_name: 'Alice Johnson', avatar_url: null },
};

function renderCard(props = {}) {
  return render(
    <MemoryRouter>
      <TripCard trip={mockTrip} {...props} />
    </MemoryRouter>
  );
}

describe('TripCard', () => {
  it('renders trip from and to addresses', () => {
    renderCard();
    expect(screen.getByText(/123 Main St/)).toBeInTheDocument();
    expect(screen.getByText(/Stanford University/)).toBeInTheDocument();
  });

  it('renders driver name', () => {
    renderCard();
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
  });

  it('renders seat count', () => {
    renderCard();
    expect(screen.getByText(/3 seats/)).toBeInTheDocument();
  });

  it('renders distance and duration', () => {
    renderCard();
    expect(screen.getByText(/28\.5 mi/)).toBeInTheDocument();
    expect(screen.getByText(/40 min/)).toBeInTheDocument();
  });

  it('renders "open" status badge', () => {
    renderCard();
    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('calls onRequest when Request Ride button is clicked', () => {
    const onRequest = vi.fn();
    renderCard({ onRequest });
    fireEvent.click(screen.getByRole('button', { name: /request ride/i }));
    expect(onRequest).toHaveBeenCalledWith(mockTrip);
  });

  it('does not show Request Ride button when trip is closed', () => {
    renderCard({ onRequest: vi.fn(), trip: { ...mockTrip, status: 'closed' } });
    const btn = screen.getByRole('button', { name: /request ride/i });
    expect(btn).toBeDisabled();
  });

  it('shows match score when showScore is true and trip has a score', () => {
    const rankedTrip = { ...mockTrip, score: 0.15, pickup_miles: 0.5, detour_miles: 1.2 };
    renderCard({ trip: rankedTrip, showScore: true });
    expect(screen.getByText(/Match score/i)).toBeInTheDocument();
    expect(screen.getByText(/0\.5 mi to pickup/)).toBeInTheDocument();
  });

  it('shows myRequest badge instead of request button when request exists', () => {
    renderCard({
      onRequest: vi.fn(),
      myRequest: { id: 'req-1', status: 'pending' },
    });
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /request ride/i })).toBeNull();
  });

  it('shows View Details button when onViewDetail is provided', () => {
    const onViewDetail = vi.fn();
    renderCard({ onViewDetail });
    expect(screen.getByRole('button', { name: /view details/i })).toBeInTheDocument();
  });

  it('calls onViewDetail with trip id when View Details is clicked', () => {
    const onViewDetail = vi.fn();
    renderCard({ onViewDetail });
    fireEvent.click(screen.getByRole('button', { name: /view details/i }));
    expect(onViewDetail).toHaveBeenCalledWith('trip-1');
  });
});
