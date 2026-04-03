<template>
  <section class="dashboard-panel admin-role-control-panel">
    <div class="dashboard-panel__head">
      <div>
        <h2>RBAC</h2>
        <p class="dashboard-panel__subcopy">Review which workspaces and permissions belong to each user role.</p>
      </div>
      <span class="dashboard-panel__pill">Admin Setup</span>
    </div>

    <div class="admin-role-control-grid">
      <article class="admin-role-control-card">
        <span class="admin-role-control-card__eyebrow">Applicant</span>
        <h3>Applicant Access</h3>
        <p>Applicants can manage profiles, apply for jobs, review opportunities, and track their own application activity.</p>
        <ul class="admin-role-control-card__list">
          <li>Profile completion and verification</li>
          <li>Job browsing and application flow</li>
          <li>Personal notifications and account status</li>
        </ul>
      </article>

      <article class="admin-role-control-card">
        <span class="admin-role-control-card__eyebrow">Business</span>
        <h3>Business Access</h3>
        <p>Business accounts can manage subscriptions, employee tools, hiring workspaces, and premium business features.</p>
        <ul class="admin-role-control-card__list">
          <li>Subscription and billing workflow</li>
          <li>Job posting and candidate review</li>
          <li>Business-only premium modules</li>
        </ul>
      </article>

      <article class="admin-role-control-card">
        <span class="admin-role-control-card__eyebrow">Admin</span>
        <h3>Admin Access</h3>
        <p>Admins oversee account creation, approval, deletion history, payment monitoring, and platform-wide controls.</p>
        <ul class="admin-role-control-card__list">
          <li>User management and approvals</li>
          <li>Payment history and plan setup</li>
          <li>Role-based governance and audits</li>
        </ul>
      </article>
    </div>
  </section>
</template>

<style scoped>
.admin-role-control-panel {
  display: grid;
  gap: 1rem;
}

.admin-role-control-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.admin-role-control-card {
  display: grid;
  gap: 0.7rem;
  padding: 1.15rem;
  border: 1px solid rgba(223, 227, 234, 0.96);
  border-radius: 1.2rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(247, 251, 249, 0.96) 100%);
}

.admin-role-control-card__eyebrow {
  display: inline-flex;
  width: fit-content;
  padding: 0.28rem 0.6rem;
  border-radius: 999px;
  background: rgba(31, 138, 88, 0.08);
  color: #1f6f46;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.admin-role-control-card h3 {
  margin: 0;
  color: #173026;
  font-size: 1rem;
  font-weight: 800;
}

.admin-role-control-card p {
  margin: 0;
  color: #6b7f72;
  font-size: 0.82rem;
  line-height: 1.55;
}

.admin-role-control-card__list {
  margin: 0;
  padding-left: 1rem;
  color: #305141;
  font-size: 0.8rem;
  line-height: 1.55;
}

@media (max-width: 900px) {
  .admin-role-control-grid {
    grid-template-columns: 1fr;
  }
}
</style>
