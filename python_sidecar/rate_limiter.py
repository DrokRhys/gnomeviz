"""
Rate Limiter for AlphaGenome API

Implements token bucket algorithm with exponential backoff for 429 responses.
"""

import time
import threading
from collections import deque
from typing import Optional


class RateLimiter:
    """
    Rate limiter using sliding window algorithm.

    Ensures we don't exceed API rate limits (default: 30 requests/minute).
    """

    def __init__(self, max_requests: int = 30, window_seconds: int = 60):
        """
        Initialize rate limiter.

        Args:
            max_requests: Maximum requests allowed in the time window
            window_seconds: Time window in seconds
        """
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.requests: deque[float] = deque()
        self.lock = threading.Lock()

        # Exponential backoff state
        self.consecutive_429s = 0
        self.base_backoff = 1.0  # Base backoff in seconds
        self.max_backoff = 60.0  # Maximum backoff in seconds

    def wait(self) -> None:
        """
        Wait if necessary to comply with rate limits.

        This method blocks until a request can be made within the rate limit.
        """
        with self.lock:
            now = time.time()
            cutoff = now - self.window_seconds

            # Remove old requests outside the window
            while self.requests and self.requests[0] < cutoff:
                self.requests.popleft()

            # Check if we need to wait
            if len(self.requests) >= self.max_requests:
                # Calculate wait time until oldest request expires
                wait_time = self.requests[0] - cutoff
                if wait_time > 0:
                    time.sleep(wait_time)

                # Recheck after waiting
                now = time.time()
                cutoff = now - self.window_seconds
                while self.requests and self.requests[0] < cutoff:
                    self.requests.popleft()

            # Record this request
            self.requests.append(time.time())

    def record_429(self) -> float:
        """
        Record a 429 response and calculate backoff time.

        Returns:
            Backoff time in seconds
        """
        with self.lock:
            self.consecutive_429s += 1
            backoff = min(
                self.base_backoff * (2 ** (self.consecutive_429s - 1)),
                self.max_backoff
            )
            return backoff

    def record_success(self) -> None:
        """Record a successful request, resetting backoff counter."""
        with self.lock:
            self.consecutive_429s = 0

    def get_current_usage(self) -> tuple[int, int]:
        """
        Get current rate limit usage.

        Returns:
            Tuple of (current_requests, max_requests)
        """
        with self.lock:
            now = time.time()
            cutoff = now - self.window_seconds

            # Count valid requests
            valid = sum(1 for r in self.requests if r >= cutoff)
            return (valid, self.max_requests)

    def remaining_capacity(self) -> int:
        """Get remaining request capacity in current window."""
        current, max_req = self.get_current_usage()
        return max(0, max_req - current)

    def time_until_reset(self) -> Optional[float]:
        """
        Get time until the oldest request expires from the window.

        Returns:
            Time in seconds, or None if no requests in window
        """
        with self.lock:
            if not self.requests:
                return None

            now = time.time()
            cutoff = now - self.window_seconds
            oldest = self.requests[0]

            if oldest < cutoff:
                return 0.0

            return oldest - cutoff


class BatchQueue:
    """
    Priority queue for batching API requests.

    Allows prioritizing certain variants (e.g., those visible on screen)
    over background requests.
    """

    def __init__(self, rate_limiter: RateLimiter):
        self.rate_limiter = rate_limiter
        self.queue: list[tuple[int, dict]] = []  # (priority, request)
        self.lock = threading.Lock()
        self.results: dict[int, dict] = {}  # variant_id -> result

    def add(self, request: dict, priority: int = 0) -> None:
        """
        Add a request to the queue.

        Args:
            request: Request dictionary with variant info
            priority: Higher priority = processed first (default: 0)
        """
        with self.lock:
            self.queue.append((priority, request))
            # Sort by priority descending
            self.queue.sort(key=lambda x: -x[0])

    def get_next(self) -> Optional[dict]:
        """
        Get the next request to process.

        Returns:
            Request dictionary, or None if queue is empty
        """
        with self.lock:
            if not self.queue:
                return None
            _, request = self.queue.pop(0)
            return request

    def has_pending(self) -> bool:
        """Check if there are pending requests."""
        with self.lock:
            return len(self.queue) > 0

    def pending_count(self) -> int:
        """Get number of pending requests."""
        with self.lock:
            return len(self.queue)

    def clear(self) -> int:
        """Clear all pending requests. Returns count cleared."""
        with self.lock:
            count = len(self.queue)
            self.queue.clear()
            return count

    def update_priority(self, variant_id: int, new_priority: int) -> bool:
        """
        Update priority of a pending request.

        Args:
            variant_id: Variant ID to update
            new_priority: New priority value

        Returns:
            True if request was found and updated
        """
        with self.lock:
            for i, (_, request) in enumerate(self.queue):
                if request.get("variant_id") == variant_id:
                    self.queue[i] = (new_priority, request)
                    self.queue.sort(key=lambda x: -x[0])
                    return True
            return False


# Example usage
if __name__ == "__main__":
    limiter = RateLimiter(max_requests=5, window_seconds=10)

    print("Testing rate limiter...")
    for i in range(10):
        start = time.time()
        limiter.wait()
        elapsed = time.time() - start
        usage = limiter.get_current_usage()
        print(f"Request {i+1}: waited {elapsed:.2f}s, usage {usage[0]}/{usage[1]}")
