use anchor_lang::prelude::*;

#[cfg(test)]
mod tests;

declare_id!("Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T");

#[program]
pub mod tethx {
    use super::*;

    pub fn initialize_protocol(ctx: Context<InitializeProtocol>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.bump = ctx.bumps.config;
        emit!(ProtocolInitialized {
            admin: config.admin
        });
        Ok(())
    }

    pub fn authorize_issuer(ctx: Context<AuthorizeIssuer>) -> Result<()> {
        let record = &mut ctx.accounts.issuer_record;
        record.authority = ctx.accounts.issuer.key();
        record.bump = ctx.bumps.issuer_record;
        emit!(IssuerAuthorized {
            issuer: record.authority
        });
        Ok(())
    }

    pub fn authorize_lender(ctx: Context<AuthorizeLender>) -> Result<()> {
        let record = &mut ctx.accounts.lender_record;
        record.authority = ctx.accounts.lender.key();
        record.bump = ctx.bumps.lender_record;
        emit!(LenderAuthorized {
            lender: record.authority
        });
        Ok(())
    }

    pub fn register_asset(
        ctx: Context<RegisterAsset>,
        receipt_hash: [u8; 32],
        owner: Pubkey,
        category: u16,
        metadata_hash: [u8; 32],
    ) -> Result<()> {
        require!(receipt_hash != [0; 32], TethxError::EmptyReceiptHash);
        require!(owner != Pubkey::default(), TethxError::InvalidOwner);
        let now = Clock::get()?.unix_timestamp;
        let asset = &mut ctx.accounts.asset;
        asset.receipt_hash = receipt_hash;
        asset.issuer = ctx.accounts.issuer.key();
        asset.owner = owner;
        asset.category = category;
        asset.metadata_hash = metadata_hash;
        asset.status = AssetStatus::Available;
        asset.active_lender = Pubkey::default();
        asset.sequence = 0;
        asset.registered_at = now;
        asset.updated_at = now;
        asset.bump = ctx.bumps.asset;
        emit!(AssetRegistered {
            asset: asset.key(),
            issuer: asset.issuer,
            owner,
            receipt_hash
        });
        Ok(())
    }

    pub fn pledge_asset(ctx: Context<PledgeAsset>) -> Result<()> {
        let asset = &mut ctx.accounts.asset;
        require!(
            asset.status == AssetStatus::Available,
            TethxError::AssetNotAvailable
        );
        asset.sequence = asset
            .sequence
            .checked_add(1)
            .ok_or(TethxError::SequenceOverflow)?;
        asset.status = AssetStatus::Pledged;
        asset.active_lender = ctx.accounts.lender.key();
        asset.updated_at = Clock::get()?.unix_timestamp;
        emit!(AssetPledged {
            asset: asset.key(),
            lender: asset.active_lender,
            sequence: asset.sequence
        });
        Ok(())
    }

    pub fn release_pledge(ctx: Context<ReleasePledge>, expected_sequence: u64) -> Result<()> {
        let asset = &mut ctx.accounts.asset;
        require!(
            asset.status == AssetStatus::Pledged,
            TethxError::AssetNotPledged
        );
        require_keys_eq!(
            asset.active_lender,
            ctx.accounts.lender.key(),
            TethxError::WrongLender
        );
        require!(
            asset.sequence == expected_sequence,
            TethxError::StaleCommitment
        );
        asset.status = AssetStatus::Available;
        asset.active_lender = Pubkey::default();
        asset.updated_at = Clock::get()?.unix_timestamp;
        emit!(PledgeReleased {
            asset: asset.key(),
            lender: ctx.accounts.lender.key(),
            sequence: expected_sequence
        });
        Ok(())
    }

    pub fn redeem_asset(ctx: Context<RedeemAsset>) -> Result<()> {
        let asset = &mut ctx.accounts.asset;
        require!(
            asset.status == AssetStatus::Available,
            TethxError::AssetNotAvailable
        );
        asset.status = AssetStatus::Redeemed;
        asset.updated_at = Clock::get()?.unix_timestamp;
        emit!(AssetRedeemed {
            asset: asset.key(),
            issuer: ctx.accounts.issuer.key()
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeProtocol<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + ProtocolConfig::INIT_SPACE, seeds = [b"protocol"], bump)]
    pub config: Account<'info, ProtocolConfig>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AuthorizeIssuer<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"protocol"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, ProtocolConfig>,
    /// CHECK: Identity only; no account data is used.
    pub issuer: UncheckedAccount<'info>,
    #[account(init, payer = admin, space = 8 + RoleRecord::INIT_SPACE, seeds = [b"issuer", issuer.key().as_ref()], bump)]
    pub issuer_record: Account<'info, RoleRecord>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AuthorizeLender<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"protocol"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, ProtocolConfig>,
    /// CHECK: Identity only; no account data is used.
    pub lender: UncheckedAccount<'info>,
    #[account(init, payer = admin, space = 8 + RoleRecord::INIT_SPACE, seeds = [b"lender", lender.key().as_ref()], bump)]
    pub lender_record: Account<'info, RoleRecord>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(receipt_hash: [u8; 32])]
pub struct RegisterAsset<'info> {
    #[account(mut)]
    pub issuer: Signer<'info>,
    #[account(seeds = [b"issuer", issuer.key().as_ref()], bump = issuer_record.bump, constraint = issuer_record.authority == issuer.key() @ TethxError::UnauthorizedIssuer)]
    pub issuer_record: Account<'info, RoleRecord>,
    #[account(init, payer = issuer, space = 8 + AssetReceipt::INIT_SPACE, seeds = [b"asset", issuer.key().as_ref(), receipt_hash.as_ref()], bump)]
    pub asset: Account<'info, AssetReceipt>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PledgeAsset<'info> {
    pub owner: Signer<'info>,
    pub lender: Signer<'info>,
    #[account(seeds = [b"lender", lender.key().as_ref()], bump = lender_record.bump, constraint = lender_record.authority == lender.key() @ TethxError::UnauthorizedLender)]
    pub lender_record: Account<'info, RoleRecord>,
    #[account(mut, seeds = [b"asset", asset.issuer.as_ref(), asset.receipt_hash.as_ref()], bump = asset.bump, has_one = owner @ TethxError::WrongOwner)]
    pub asset: Account<'info, AssetReceipt>,
}

#[derive(Accounts)]
pub struct ReleasePledge<'info> {
    pub lender: Signer<'info>,
    #[account(mut, seeds = [b"asset", asset.issuer.as_ref(), asset.receipt_hash.as_ref()], bump = asset.bump)]
    pub asset: Account<'info, AssetReceipt>,
}

#[derive(Accounts)]
pub struct RedeemAsset<'info> {
    pub issuer: Signer<'info>,
    #[account(mut, seeds = [b"asset", asset.issuer.as_ref(), asset.receipt_hash.as_ref()], bump = asset.bump, has_one = issuer @ TethxError::WrongCustodian)]
    pub asset: Account<'info, AssetReceipt>,
}

#[account]
#[derive(InitSpace)]
pub struct ProtocolConfig {
    pub admin: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct RoleRecord {
    pub authority: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct AssetReceipt {
    pub receipt_hash: [u8; 32],
    pub issuer: Pubkey,
    pub owner: Pubkey,
    pub category: u16,
    pub metadata_hash: [u8; 32],
    pub status: AssetStatus,
    pub active_lender: Pubkey,
    pub sequence: u64,
    pub registered_at: i64,
    pub updated_at: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq, InitSpace)]
pub enum AssetStatus {
    Available,
    Pledged,
    Redeemed,
}

#[event]
pub struct ProtocolInitialized {
    pub admin: Pubkey,
}
#[event]
pub struct IssuerAuthorized {
    pub issuer: Pubkey,
}
#[event]
pub struct LenderAuthorized {
    pub lender: Pubkey,
}
#[event]
pub struct AssetRegistered {
    pub asset: Pubkey,
    pub issuer: Pubkey,
    pub owner: Pubkey,
    pub receipt_hash: [u8; 32],
}
#[event]
pub struct AssetPledged {
    pub asset: Pubkey,
    pub lender: Pubkey,
    pub sequence: u64,
}
#[event]
pub struct PledgeReleased {
    pub asset: Pubkey,
    pub lender: Pubkey,
    pub sequence: u64,
}
#[event]
pub struct AssetRedeemed {
    pub asset: Pubkey,
    pub issuer: Pubkey,
}

#[error_code]
pub enum TethxError {
    #[msg("Receipt hash cannot be empty")]
    EmptyReceiptHash,
    #[msg("Owner public key is invalid")]
    InvalidOwner,
    #[msg("Issuer is not authorized")]
    UnauthorizedIssuer,
    #[msg("Lender is not authorized")]
    UnauthorizedLender,
    #[msg("Asset is not available")]
    AssetNotAvailable,
    #[msg("Asset is not pledged")]
    AssetNotPledged,
    #[msg("Only the recorded lender can release this pledge")]
    WrongLender,
    #[msg("Commitment sequence is stale")]
    StaleCommitment,
    #[msg("Commitment sequence overflow")]
    SequenceOverflow,
    #[msg("Only the owner can authorize a pledge")]
    WrongOwner,
    #[msg("Only the registered custodian can redeem")]
    WrongCustodian,
}
