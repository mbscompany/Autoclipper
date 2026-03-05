# Monetization Model

## Overview
Freemium model with usage-based limits to control costs while driving conversions.

---

## Tier Structure

### Free Tier
**Price:** $0/month

**Target:** Casual creators, trial users

| Feature | Limit |
|---------|-------|
| Projects | 5 active |
| Video length | 10 minutes max |
| Storage | 2 GB |
| Exports/day | 3 |
| Export quality | 720p max |
| Watermark | AutoClip watermark required |
| Captions | Auto-generate (small model) |
| Caption export (SRT) | ✗ |
| Original retention | 7 days |
| Export retention | 3 days |
| Priority queue | Low |

---

### Pro Tier
**Price:** $12/month (or $99/year - 2 months free)

**Target:** Active creators, small influencers

| Feature | Limit |
|---------|-------|
| Projects | 50 active |
| Video length | 30 minutes max |
| Storage | 25 GB |
| Exports/day | 25 |
| Export quality | 1080p |
| Watermark | No watermark |
| Captions | Auto-generate (medium model) |
| Caption export (SRT/VTT) | ✓ |
| Original retention | 30 days |
| Export retention | 14 days |
| Priority queue | Medium |
| **Bonus** | |
| Custom caption styles | ✓ |
| Batch export | ✓ (up to 5) |

---

### Business Tier
**Price:** $39/month (or $349/year - 2 months free)

**Target:** Agencies, power users, teams

| Feature | Limit |
|---------|-------|
| Projects | Unlimited |
| Video length | 60 minutes max |
| Storage | 100 GB |
| Exports/day | Unlimited |
| Export quality | 4K |
| Watermark | No watermark + custom watermark option |
| Captions | Auto-generate (large-v3 model) |
| Caption export (SRT/VTT) | ✓ |
| Original retention | 90 days |
| Export retention | 30 days |
| Priority queue | High |
| **Bonus** | |
| Team members | 3 included (+$10/seat) |
| API access | ✓ |
| Translation | ✓ |
| Custom fonts | ✓ |
| Bulk URL import | ✓ |
| Priority support | ✓ |

---

## Feature Comparison Matrix

| Feature | Free | Pro | Business |
|---------|:----:|:---:|:--------:|
| **Upload** |
| Direct upload | ✓ | ✓ | ✓ |
| URL import | ✓ | ✓ | ✓ |
| Bulk URL import | ✗ | ✗ | ✓ |
| Max video length | 10 min | 30 min | 60 min |
| **Editing** |
| Trim/split clips | ✓ | ✓ | ✓ |
| Aspect ratio presets | ✓ | ✓ | ✓ |
| Crop positioning | ✓ | ✓ | ✓ |
| **Captions** |
| Auto-generate | ✓ | ✓ | ✓ |
| Edit captions | ✓ | ✓ | ✓ |
| Word highlighting | ✓ | ✓ | ✓ |
| Custom styles | ✗ | ✓ | ✓ |
| Custom fonts | ✗ | ✗ | ✓ |
| Export SRT/VTT | ✗ | ✓ | ✓ |
| Translation | ✗ | ✗ | ✓ |
| **Export** |
| Max resolution | 720p | 1080p | 4K |
| Watermark-free | ✗ | ✓ | ✓ |
| Custom watermark | ✗ | ✗ | ✓ |
| Batch export | ✗ | 5 at once | Unlimited |
| **Storage** |
| Active projects | 5 | 50 | Unlimited |
| Total storage | 2 GB | 25 GB | 100 GB |
| Original retention | 7 days | 30 days | 90 days |
| Export retention | 3 days | 14 days | 30 days |
| **Other** |
| Team members | ✗ | ✗ | 3 (+$10/seat) |
| API access | ✗ | ✗ | ✓ |
| Priority support | ✗ | ✗ | ✓ |

---

## Usage-Based Add-ons

For users who need specific overages:

| Add-on | Price | Notes |
|--------|-------|-------|
| +10 exports | $2 | One-time, expires end of month |
| +25 GB storage | $5/month | Recurring |
| +30 min video length | $3/video | Per-project |
| 4K export (Pro users) | $1/export | Pay per use |
| SRT export (Free users) | $0.50/export | Pay per use |

---

## Revenue Projections

### Assumptions
- 10,000 registered users
- Conversion rate: 5% Free → Pro, 1% Free → Business
- Monthly churn: 5%

### Monthly Revenue Model
```
Free users: 9,400 (94%)
Pro users: 500 (5%)      × $12 = $6,000
Business users: 100 (1%) × $39 = $3,900
                              ──────────
                              $9,900/month
```

### Cost Structure
```
OCI Infrastructure:
- Object Storage: ~$500/month (50TB)
- Compute (workers): ~$800/month
- Database: ~$200/month
- Networking: ~$100/month
                    ────────
                    ~$1,600/month

Margin: ~84%
```

---

## Conversion Strategies

### Free → Pro Triggers
1. **Soft paywall:** "Export in 1080p" → Pro upgrade prompt
2. **Usage limit:** "3/3 exports used today" → Show Pro benefits
3. **Feature teaser:** Show SRT download button, grayed out for Free
4. **Watermark removal:** "Remove watermark with Pro"
5. **Quality preview:** Show side-by-side 720p vs 1080p

### Pro → Business Triggers
1. **Team invite:** "Invite team members" → Business upsell
2. **API interest:** Documentation visible, "Unlock API access"
3. **Volume usage:** Hitting 25 export/day limit regularly
4. **4K request:** "Export in 4K with Business"

---

## Payment Integration

### Recommended: Stripe
- Subscription management
- Usage-based billing
- Webhook for status updates
- Customer portal for self-service

### Implementation
```typescript
// Stripe subscription creation
const subscription = await stripe.subscriptions.create({
  customer: customerId,
  items: [{ price: 'price_pro_monthly' }],
  payment_behavior: 'default_incomplete',
  expand: ['latest_invoice.payment_intent'],
});

// Handle webhook events
switch (event.type) {
  case 'customer.subscription.created':
  case 'customer.subscription.updated':
    await updateUserTier(subscription);
    break;
  case 'customer.subscription.deleted':
    await downgradeToFree(customerId);
    break;
  case 'invoice.payment_failed':
    await handleFailedPayment(invoice);
    break;
}
```

### Stripe Pricing IDs
```
Free:     N/A (default)
Pro:      
  - Monthly: price_pro_monthly ($12)
  - Yearly:  price_pro_yearly ($99)
Business:
  - Monthly: price_business_monthly ($39)
  - Yearly:  price_business_yearly ($349)
Add-ons:
  - Extra exports: price_addon_exports ($2)
  - Extra storage: price_addon_storage ($5)
```

---

## Rate Limiting Implementation

### Database Fields
```sql
-- users table
tier VARCHAR(20) DEFAULT 'free',
exports_today INT DEFAULT 0,
exports_reset_at TIMESTAMP WITH TIME ZONE,
storage_used_bytes BIGINT DEFAULT 0
```

### Middleware Check
```typescript
async function checkExportLimit(userId: string): Promise<boolean> {
  const user = await getUser(userId);
  const limits = TIER_LIMITS[user.tier];
  
  // Reset daily counter if needed
  if (user.exports_reset_at < new Date()) {
    await resetDailyExports(userId);
    return true;
  }
  
  // Check limit
  if (user.exports_today >= limits.exports_per_day) {
    throw new RateLimitError({
      code: 'EXPORT_LIMIT_REACHED',
      limit: limits.exports_per_day,
      reset_at: user.exports_reset_at,
      upgrade_url: '/pricing'
    });
  }
  
  return true;
}
```

### Tier Limits Configuration
```typescript
const TIER_LIMITS = {
  free: {
    projects_max: 5,
    video_length_seconds: 600,  // 10 min
    storage_bytes: 2 * 1024 * 1024 * 1024,  // 2 GB
    exports_per_day: 3,
    max_resolution: 720,
    watermark: true,
    queue_priority: 0,
    caption_model: 'small',
    retention_original_days: 7,
    retention_export_days: 3,
  },
  pro: {
    projects_max: 50,
    video_length_seconds: 1800,  // 30 min
    storage_bytes: 25 * 1024 * 1024 * 1024,  // 25 GB
    exports_per_day: 25,
    max_resolution: 1080,
    watermark: false,
    queue_priority: 1,
    caption_model: 'medium',
    retention_original_days: 30,
    retention_export_days: 14,
  },
  business: {
    projects_max: Infinity,
    video_length_seconds: 3600,  // 60 min
    storage_bytes: 100 * 1024 * 1024 * 1024,  // 100 GB
    exports_per_day: Infinity,
    max_resolution: 2160,  // 4K
    watermark: false,
    queue_priority: 2,
    caption_model: 'large-v3',
    retention_original_days: 90,
    retention_export_days: 30,
  }
};
```

---

## Launch Strategy

### Phase 1: Beta (Weeks 1-4)
- Free tier only
- Limited to 1000 users
- Gather feedback
- All features unlocked (test Pro/Business features)

### Phase 2: Soft Launch (Weeks 5-8)
- Open registration
- Introduce Pro tier ($9 early bird pricing)
- Free tier with watermark

### Phase 3: Full Launch (Week 9+)
- All tiers active
- Normal pricing
- Marketing push
- Affiliate program (20% commission)

---

## Competitive Positioning

| Competitor | Price | Our Advantage |
|------------|-------|---------------|
| CapCut Pro | $8/month | Simpler, clip-focused |
| Descript | $12/month | Lower price, no monthly limit |
| Opus Clip | $19/month | URL import, cheaper |
| Vizard | $20/month | Better free tier |

**Key Differentiator:** Fast, simple, social-focused with generous free tier.
