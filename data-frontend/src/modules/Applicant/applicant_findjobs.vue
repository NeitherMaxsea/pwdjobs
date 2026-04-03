<script setup>
defineProps({
  jobsLoading: { type: Boolean, default: false },
  findJobsQuery: { type: String, default: '' },
  activeJobSuggestion: { type: String, default: '' },
  applicantJobSuggestions: { type: Array, default: () => [] },
  filteredApplicantJobs: { type: Array, default: () => [] },
  selectedFindJob: { type: Object, default: null },
  shouldShowApplicantJobNewTag: { type: Function, required: true },
})

defineEmits([
  'update:findJobsQuery',
  'clear-job-suggestion',
  'apply-job-suggestion',
  'select-find-job',
  'close-find-job',
  'save-applicant-job',
  'apply-applicant-job',
])
</script>

<template>
  <section class="applicant-find-jobs">
    <section class="applicant-find-jobs__hero">
      <div class="applicant-find-jobs__searchbar">
        <button type="button" class="applicant-find-jobs__location">
          <i class="bi bi-geo-alt-fill" />
          <span>Around You</span>
          <i class="bi bi-chevron-down" />
        </button>

        <label class="applicant-find-jobs__searchfield">
          <i class="bi bi-search" />
          <input
            :value="findJobsQuery"
            type="text"
            placeholder="Search by title, company or any job keyword..."
            @input="$emit('update:findJobsQuery', $event.target.value)"
            @input.capture="$emit('clear-job-suggestion')"
          >
        </label>

        <button type="button" class="applicant-find-jobs__toolbar-button applicant-find-jobs__toolbar-button--ghost">
          <i class="bi bi-sliders" />
          <span>Filter</span>
        </button>

        <button type="button" class="applicant-find-jobs__toolbar-button applicant-find-jobs__toolbar-button--primary">
          <i class="bi bi-search" />
          <span>Find</span>
        </button>
      </div>

      <div class="applicant-find-jobs__suggestions">
        <span class="applicant-find-jobs__suggestions-label">Suggestion</span>
        <div class="applicant-find-jobs__suggestions-list">
          <button
            v-for="suggestion in applicantJobSuggestions"
            :key="suggestion"
            type="button"
            class="applicant-find-jobs__suggestion-chip"
            :class="{ 'is-active': activeJobSuggestion === suggestion }"
            @click="$emit('apply-job-suggestion', suggestion)"
          >
            {{ suggestion }}
          </button>
        </div>
      </div>
    </section>

    <section class="applicant-find-jobs__results-head">
      <div>
        <h3>Showing {{ filteredApplicantJobs.length }} Jobs Results</h3>
        <p>Based on your preference and live public job posts.</p>
      </div>

      <div class="applicant-find-jobs__results-tools">
        <span class="applicant-find-jobs__results-chip"><i class="bi bi-briefcase" /> Full-time</span>
        <span class="applicant-find-jobs__results-chip"><i class="bi bi-clock-history" /> Flexible</span>
        <button type="button" class="applicant-find-jobs__results-select">
          <i class="bi bi-funnel" />
          <span>Newest</span>
          <i class="bi bi-chevron-down" />
        </button>
      </div>
    </section>

    <section class="applicant-find-jobs__layout">
      <article class="applicant-panel applicant-find-jobs__list-panel">
        <div v-if="jobsLoading" class="applicant-find-jobs__loading">
          <i class="bi bi-arrow-repeat" aria-hidden="true" />
          <span>Loading job posts...</span>
        </div>

        <div v-else-if="filteredApplicantJobs.length" class="applicant-find-jobs__list">
          <button
            v-for="job in filteredApplicantJobs"
            :key="job.id"
            type="button"
            class="applicant-job-card"
            @click="$emit('select-find-job', job.id)"
          >
            <div class="applicant-job-card__header">
              <div class="applicant-job-card__logo" aria-hidden="true">
                <img v-if="job.logoUrl" :src="job.logoUrl" alt="" class="applicant-job-card__logo-image" />
                <template v-else>{{ job.companyInitials }}</template>
              </div>

              <div class="applicant-job-card__headline">
                <h4>{{ job.title }}</h4>
                <p class="applicant-job-card__company">
                  <i class="bi bi-building" />
                  <span>{{ job.companyName }}</span>
                </p>
              </div>

              <div class="applicant-job-card__badges">
                <span v-if="shouldShowApplicantJobNewTag(job)" class="applicant-job-card__tag applicant-job-card__tag--new">New</span>
                <span class="applicant-job-card__vacancies">{{ job.vacancies }} Vacancy<span v-if="job.vacancies !== 1">ies</span></span>
              </div>
            </div>

            <p class="applicant-job-card__description">{{ job.description }}</p>

            <div class="applicant-job-card__divider" />

            <div class="applicant-job-card__meta">
              <span class="applicant-job-card__pill">
                <i class="bi bi-geo-alt" />
                {{ job.location }}
              </span>
              <span class="applicant-job-card__pill">
                <i class="bi bi-briefcase" />
                {{ job.setup }}
              </span>
              <span class="applicant-job-card__pill">
                <i class="bi bi-people" />
                {{ job.vacancies }} Vacancy<span v-if="job.vacancies !== 1">ies</span>
              </span>
              <span class="applicant-job-card__pill applicant-job-card__pill--salary">
                <i class="bi bi-cash-stack" />
                {{ job.salary }}
              </span>
              <span class="applicant-job-card__pill applicant-job-card__pill--date">
                <i class="bi bi-calendar-event" />
                {{ job.postedDate }}
              </span>
            </div>
          </button>
        </div>

        <div v-else class="applicant-find-jobs__empty">
          <i class="bi bi-briefcase" aria-hidden="true" />
          <h3>No matching jobs yet.</h3>
          <p>Try another keyword or suggestion chip to browse more openings.</p>
        </div>
      </article>
    </section>

    <Transition name="applicant-job-drawer">
      <div
        v-if="selectedFindJob"
        class="applicant-job-drawer-overlay"
        @click.self="$emit('close-find-job')"
      >
        <aside class="applicant-job-drawer" aria-label="Job details">
          <div class="applicant-job-drawer__head">
            <div class="applicant-job-drawer__topbar">
              <div class="applicant-find-jobs__badges">
                <span class="applicant-find-jobs__badge applicant-find-jobs__badge--status">
                  <i class="bi bi-dot" /> Open
                </span>
                <span class="applicant-find-jobs__badge applicant-find-jobs__badge--posted">
                  <i class="bi bi-clock-history" /> {{ selectedFindJob.postedDate }}
                </span>
              </div>
              <button type="button" class="applicant-job-drawer__close applicant-job-drawer__close--labeled" @click="$emit('close-find-job')">
                <i class="bi bi-x-lg" />
                <span>Close</span>
              </button>
            </div>

            <div class="applicant-job-drawer__head-card">
              <div class="applicant-job-drawer__hero">
                <div class="applicant-find-jobs__detail-brand">
                  <div class="applicant-job-card__logo applicant-job-card__logo--large" aria-hidden="true">
                    <img v-if="selectedFindJob.logoUrl" :src="selectedFindJob.logoUrl" alt="" class="applicant-job-card__logo-image" />
                    <template v-else>{{ selectedFindJob.companyInitials }}</template>
                  </div>
                  <div class="applicant-job-drawer__copy">
                    <h3>{{ selectedFindJob.title }}</h3>
                    <p class="applicant-find-jobs__detail-company">
                      <i class="bi bi-building" />
                      <span>{{ selectedFindJob.companyName }}</span>
                    </p>
                  </div>
                </div>

                <button type="button" class="applicant-job-drawer__map-button">
                  <i class="bi bi-map" />
                  <span>View Map</span>
                </button>
              </div>

              <div class="applicant-find-jobs__chips applicant-find-jobs__chips--hero">
                <span><i class="bi bi-geo-alt" /> {{ selectedFindJob.location }}</span>
                <span><i class="bi bi-briefcase" /> {{ selectedFindJob.category }}</span>
                <span><i class="bi bi-clock" /> {{ selectedFindJob.type }}</span>
                <span><i class="bi bi-people" /> {{ selectedFindJob.vacancies }} Vacancies</span>
              </div>
            </div>
          </div>

          <div class="applicant-job-drawer__body">
            <div class="applicant-find-jobs__detail">
              <article class="applicant-find-jobs__detail-block applicant-find-jobs__detail-block--full applicant-find-jobs__detail-block--description">
                <p class="applicant-find-jobs__detail-label applicant-find-jobs__detail-label--with-icon">
                  <i class="bi bi-file-text" />
                  <span>Job Description</span>
                </p>
                <p class="applicant-find-jobs__detail-text applicant-find-jobs__detail-text--lead">{{ selectedFindJob.description }}</p>
              </article>

              <article class="applicant-find-jobs__detail-block applicant-find-jobs__detail-block--full applicant-find-jobs__detail-block--info">
                <p class="applicant-find-jobs__detail-label applicant-find-jobs__detail-label--with-icon">
                  <i class="bi bi-person-lines-fill" />
                  <span>Language and Age Preference</span>
                </p>
                <div class="applicant-find-jobs__info-list">
                  <div class="applicant-find-jobs__info-row">
                    <i class="bi bi-translate" />
                    <span class="applicant-find-jobs__info-key">Languages:</span>
                    <strong>{{ selectedFindJob.languages.length ? selectedFindJob.languages.join(', ') : 'No language requirements provided.' }}</strong>
                  </div>
                  <div class="applicant-find-jobs__info-row">
                    <i class="bi bi-person-badge" />
                    <span class="applicant-find-jobs__info-key">Preferred Age:</span>
                    <strong>{{ selectedFindJob.preferredAgeRange }}</strong>
                  </div>
                </div>
              </article>

              <div class="applicant-find-jobs__detail-grid applicant-find-jobs__detail-grid--split">
                <article class="applicant-find-jobs__detail-block">
                  <p class="applicant-find-jobs__detail-label applicant-find-jobs__detail-label--with-icon">
                    <i class="bi bi-check2-circle" />
                    <span>Qualifications</span>
                  </p>
                  <ul class="applicant-find-jobs__detail-list applicant-find-jobs__detail-list--clean">
                    <li v-for="item in (selectedFindJob.qualifications.length ? selectedFindJob.qualifications : ['No qualifications provided.'])" :key="item">
                      {{ item }}
                    </li>
                  </ul>
                </article>

                <article class="applicant-find-jobs__detail-block">
                  <p class="applicant-find-jobs__detail-label applicant-find-jobs__detail-label--with-icon">
                    <i class="bi bi-list-task" />
                    <span>Responsibilities</span>
                  </p>
                  <ul class="applicant-find-jobs__detail-list applicant-find-jobs__detail-list--clean">
                    <li v-for="item in (selectedFindJob.responsibilities.length ? selectedFindJob.responsibilities : ['No responsibilities provided.'])" :key="item">
                      {{ item }}
                    </li>
                  </ul>
                </article>
              </div>

              <div class="applicant-find-jobs__stat-grid applicant-find-jobs__stat-grid--stacked">
                <article class="applicant-find-jobs__stat-card applicant-find-jobs__stat-card--accent">
                  <p class="applicant-find-jobs__stat-label">Salary Range</p>
                  <p class="applicant-find-jobs__stat-value">{{ selectedFindJob.salary }}</p>
                </article>

                <article class="applicant-find-jobs__stat-card">
                  <p class="applicant-find-jobs__stat-label">Suitable For</p>
                  <p class="applicant-find-jobs__stat-fit">
                    <i class="bi bi-universal-access-circle" />
                    <span>{{ selectedFindJob.disabilityFit }}</span>
                  </p>
                </article>
              </div>

              <div class="applicant-job-drawer__actions">
                <button type="button" class="applicant-job-drawer__action applicant-job-drawer__action--secondary" @click="$emit('save-applicant-job', selectedFindJob)">
                  <i class="bi bi-bookmark" />
                  <span>Save</span>
                </button>
                <button type="button" class="applicant-job-drawer__action applicant-job-drawer__action--primary" @click="$emit('apply-applicant-job', selectedFindJob)">
                  <i class="bi bi-send" />
                  <span>Apply Now</span>
                </button>
              </div>

              <p class="applicant-job-drawer__vacancies-note">
                <i class="bi bi-people" />
                <span>{{ selectedFindJob.vacancies }} Vacancies Available</span>
              </p>
            </div>
          </div>
        </aside>
      </div>
    </Transition>
  </section>
</template>

<style scoped src="@/components/applicant_dashboard.css"></style>
