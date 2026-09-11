# Cart + Authentication Isolation Verification

This patch fixes the shared-browser cart bug from Milestone 3/4.

## Expected storage model

- Logged out: guest cart lives in browser localStorage under `selco-guest-cart-v2`.
- Logged in: cart lives in MongoDB `carts` and is keyed by the authenticated user ID.
- The old shared key `selco-cart-v1` is removed on load because it cannot be safely attributed to any account.

## Test A — account cart disappears on logout

1. Sign in as User A.
2. Add a purchasable demo product.
3. Open `/cart` and confirm the heading says `Your cart · Account`.
4. Refresh: the product must remain.
5. Sign out.
6. Open `/cart`.

Expected: User A's product is no longer visible. The cart is now an empty Guest cart unless the guest had separate items.

## Test B — guest cart merges on login

1. Stay logged out.
2. Add a product to the guest cart.
3. Confirm `/cart` says `Your cart · Guest`.
4. Sign in as User A.

Expected: the guest item is merged into User A's MongoDB cart and the guest localStorage entry is cleared after a successful merge.

## Test C — accounts are isolated

1. While signed in as User A, add Product A.
2. Sign out.
3. Sign in as User B.

Expected: User B does not see User A's cart. User B sees only their own saved cart plus any guest items intentionally added while logged out.

4. Add Product B as User B, then sign out and sign back into User A.

Expected: User A sees their own cart, not User B's Product B.

## Test D — Atlas

After at least one signed-in user adds a product, refresh MongoDB Atlas.

Expected collection:

```text
carts
```

A cart document should look conceptually like:

```json
{
  "user": "<User ObjectId>",
  "items": [
    {
      "product": "<Product ObjectId>",
      "quantity": 5
    }
  ]
}
```

The cart does not trust browser prices. When the frontend reads an account cart, the API builds the display data from the current Product document.

## Test E — API protection

While logged out, request:

```text
GET http://localhost:5000/api/cart
```

Expected: HTTP 401.

After login, the same request should return only that user's cart.

## Test F — MOQ and product validation

For a signed-in user:

- Quantity updates must never fall below the product MOQ.
- CUSTOM-only products cannot be added to `/api/cart/items`.
- Inactive products cannot be newly added.
- If a product already in a cart becomes unavailable, a later cart read removes it from the usable cart.

## Pass condition

The fix is verified when User A, Guest, and User B can each hold independent cart state without seeing one another's account items.
