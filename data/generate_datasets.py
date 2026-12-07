import os
import numpy as np
import pandas as pd

np.random.seed(42)

os.makedirs('data/output', exist_ok=True)

print("Generating Dataset 1: Consumer App (users.csv, events.csv)...")
n_users = 20000
start_date = pd.Timestamp('2026-01-01')
end_date = pd.Timestamp('2026-03-31')
date_range_days = (end_date - start_date).days + 1

signup_days = np.random.choice(date_range_days, size=n_users)
signup_timestamps = start_date + pd.to_timedelta(signup_days, unit='D') + pd.to_timedelta(np.random.randint(0, 24*3600, size=n_users), unit='s')

platforms = np.random.choice(['iOS', 'Android'], size=n_users, p=[0.45, 0.55])
countries = np.random.choice(['IN', 'US', 'UK', 'CA'], size=n_users, p=[0.50, 0.30, 0.10, 0.10])
channels = np.random.choice(['organic', 'referral', 'paid_ads'], size=n_users, p=[0.40, 0.30, 0.30])

users_df = pd.DataFrame({
    'user_id': [f'U{i:05d}' for i in range(n_users)],
    'signup_date': signup_timestamps,
    'platform': platforms,
    'country': countries,
    'acquisition_channel': channels,
    'day_of_signup': signup_days
})

# Planted insights for Consumer App:
# 1. Android activation drop after day 49 (Feb 19)
# 2. Referral vs Paid Ads D7 retention
# 3. Weekend vs Weekday D7 retention

activation_prob = np.where(users_df['acquisition_channel'] == 'referral', 0.65, 0.50)
activation_prob = np.where(users_df['acquisition_channel'] == 'paid_ads', activation_prob - 0.05, activation_prob)

is_android = users_df['platform'] == 'Android'
post_release = users_df['day_of_signup'] >= 49
activation_prob = np.where(is_android & post_release, activation_prob - 0.15, activation_prob)
activation_prob = np.clip(activation_prob, 0.05, 0.95)

activated = np.random.rand(n_users) < activation_prob
users_df['activated'] = activated.astype(int)

events_list = []
for idx, row in users_df.iterrows():
    events_list.append({
        'user_id': row['user_id'],
        'event_name': 'signup',
        'timestamp': row['signup_date']
    })
    if row['activated']:
        act_offset = pd.to_timedelta(np.random.randint(1, 1440), unit='m')
        events_list.append({
            'user_id': row['user_id'],
            'event_name': 'key_action',
            'timestamp': row['signup_date'] + act_offset
        })
    
    is_weekend = row['signup_date'].dayofweek in [5, 6]
    channel = row['acquisition_channel']
    base_retention_prob = 0.40 if channel == 'referral' else (0.18 if channel == 'paid_ads' else 0.30)
    if is_weekend:
        base_retention_prob *= 0.75
        
    if np.random.rand() < base_retention_prob:
        ret_day_offset = pd.to_timedelta(np.random.randint(7, 30), unit='D') + pd.to_timedelta(np.random.randint(0, 24*3600), unit='s')
        ret_timestamp = row['signup_date'] + ret_day_offset
        if ret_timestamp <= end_date:
            events_list.append({
                'user_id': row['user_id'],
                'event_name': 'app_open',
                'timestamp': ret_timestamp
            })

events_df = pd.DataFrame(events_list)

users_export = users_df[['user_id', 'signup_date', 'platform', 'country', 'acquisition_channel']]
users_export.to_csv('data/output/users.csv', index=False)
events_df.to_csv('data/output/events.csv', index=False)


print("Generating Dataset 2: E-commerce Funnel (sessions.csv)...")
n_sessions = 50000
platforms_ec = np.random.choice(['mobile', 'desktop'], size=n_sessions, p=[0.70, 0.30])
payment_methods = np.random.choice(['credit_card', 'upi', 'netbanking', 'wallet'], size=n_sessions, p=[0.40, 0.30, 0.15, 0.15])

view = np.ones(n_sessions, dtype=int)
add_to_cart = (np.random.rand(n_sessions) < 0.60).astype(int)
checkout = np.where(add_to_cart == 1, (np.random.rand(n_sessions) < 0.50).astype(int), 0)

payment_prob = np.where(checkout == 1, 0.80, 0)
is_mobile = platforms_ec == 'mobile'
is_wallet = payment_methods == 'wallet'
payment_prob = np.where(is_mobile & is_wallet & (checkout == 1), payment_prob - 0.45, payment_prob)
payment = np.where(checkout == 1, (np.random.rand(n_sessions) < payment_prob).astype(int), 0)

order = np.where(payment == 1, (np.random.rand(n_sessions) < 0.95).astype(int), 0)

sessions_df = pd.DataFrame({
    'session_id': [f'S{i:06d}' for i in range(n_sessions)],
    'user_id': [f'U{np.random.randint(0, n_users):05d}' for i in range(n_sessions)],
    'timestamp': start_date + pd.to_timedelta(np.random.randint(0, date_range_days*86400, size=n_sessions), unit='s'),
    'platform': platforms_ec,
    'payment_method': payment_methods,
    'view': view,
    'add_to_cart': add_to_cart,
    'checkout': checkout,
    'payment': payment,
    'order': order
})
sessions_df.to_csv('data/output/sessions.csv', index=False)


print("Generating Dataset 3: A/B Test (ab_test.csv)...")
n_ab_users = 10000
variant = np.random.choice(['control', 'treatment'], size=n_ab_users, p=[0.5, 0.5])

conv_prob = np.where(variant == 'treatment', 0.122, 0.100)
converted = (np.random.rand(n_ab_users) < conv_prob).astype(int)

revenue = np.where(converted == 1, np.random.exponential(scale=50.0, size=n_ab_users) + 10, 0.0)

latency = np.where(variant == 'treatment', 
                   np.random.normal(loc=280, scale=40, size=n_ab_users), 
                   np.random.normal(loc=220, scale=35, size=n_ab_users))
latency = np.clip(latency, 80, 800)

ab_df = pd.DataFrame({
    'user_id': [f'AB{i:05d}' for i in range(n_ab_users)],
    'variant': variant,
    'converted': converted,
    'revenue': np.round(revenue, 2),
    'latency_ms': np.round(latency, 1)
})
ab_df.to_csv('data/output/ab_test.csv', index=False)

print("All datasets generated successfully in data/output/.")

print("\n--- VERIFICATION SUMMARY ---")
users_df['signup_date'] = pd.to_datetime(users_df['signup_date'])
pre_release_android = users_df[(users_df['platform'] == 'Android') & (users_df['day_of_signup'] < 49)]
post_release_android = users_df[(users_df['platform'] == 'Android') & (users_df['day_of_signup'] >= 49)]
pre_act_rate = pre_release_android['activated'].mean()
post_act_rate = post_release_android['activated'].mean()
print(f"1a. Android Activation Rate (Pre-Day 50): {pre_act_rate:.1%}")
print(f"1b. Android Activation Rate (Post-Day 50): {post_act_rate:.1%}")
print(f"    Drop: {(pre_act_rate - post_act_rate):.1%}")

merged_events = events_df.merge(users_df[['user_id', 'signup_date', 'acquisition_channel']], on='user_id')
merged_events['days_since_signup'] = (merged_events['timestamp'] - merged_events['signup_date']).dt.total_seconds() / 86400
retained_users = merged_events[merged_events['days_since_signup'] >= 7]['user_id'].unique()
users_df['retained_d7'] = users_df['user_id'].isin(retained_users)
ret_by_channel = users_df.groupby('acquisition_channel')['retained_d7'].mean()
print("1c. D7 Retention by Acquisition Channel:")
for ch, rate in ret_by_channel.items():
    print(f"    - {ch}: {rate:.1%}")

users_df['is_weekend'] = users_df['signup_date'].dt.dayofweek.isin([5, 6])
ret_by_weekend = users_df.groupby('is_weekend')['retained_d7'].mean()
print(f"1d. D7 Retention (Weekday): {ret_by_weekend[False]:.1%}")
print(f"    D7 Retention (Weekend): {ret_by_weekend[True]:.1%}")

print("\n2. E-commerce Funnel (Checkout to Payment Conversion by Platform & Payment Method):")
for (plat, pm), group in sessions_df.groupby(['platform', 'payment_method']):
    checkout_count = group['checkout'].sum()
    payment_count = group['payment'].sum()
    conv = payment_count / checkout_count if checkout_count > 0 else 0
    print(f"    - Platform: {plat:<8} | Payment: {pm:<12} | Checkout->Payment Conv: {conv:.1%} (Checkouts: {checkout_count}, Payments: {payment_count})")

print("\n3. A/B Test Summary:")
ab_summary = ab_df.groupby('variant').agg(
    users=('user_id', 'count'),
    conversions=('converted', 'sum'),
    conversion_rate=('converted', 'mean'),
    avg_revenue=('revenue', 'mean'),
    avg_latency=('latency_ms', 'mean')
)
print(ab_summary)
